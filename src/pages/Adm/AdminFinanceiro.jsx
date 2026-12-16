import { useEffect, useMemo, useRef, useState } from 'react';
import { Edit, Plus, Search, Trash2, X } from 'lucide-react';
import AdminSidebar from './AdminSidebar';
import {
    carregarCobrancas, hojeISO, novoId, salvarCobrancas, somarDias,
} from '../../lib/financeiroStorage';
import styles from './AdminFinanceiro.module.css';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : '—');
const ROTULO_STATUS = {
    pendente: 'Pendente',
    vencida: 'Vencida',
    paga: 'Paga',
    isenta: 'Isenta',
    cancelada: 'Cancelada',
};
const situacaoDe = (cobranca, hoje) => {
    const status = cobranca.status || 'pendente';
    if (status === 'pendente' && cobranca.vencimento < hoje) return 'vencida';
    return Object.prototype.hasOwnProperty.call(ROTULO_STATUS, status) ? status : 'pendente';
};

const mascararCpf = (valor) => {
    const d = valor.replace(/\D/g, '').slice(0, 11);
    if (d.length <= 3) return d;
    if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
    if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
    return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
};

function Modal({ titulo, onClose, children, largura = 600 }) {
    useEffect(() => {
        const aoTeclar = (evento) => {
            if (evento.key === 'Escape') onClose();
        };
        document.addEventListener('keydown', aoTeclar);
        return () => document.removeEventListener('keydown', aoTeclar);
    }, [onClose]);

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
                    <button type="button" className={styles.iconBtn} onClick={onClose} aria-label="Fechar">
                        <X size={20} />
                    </button>
                </header>
                {children}
            </div>
        </div>
    );
}

function FormCobranca({ inicial, hoje, onSalvar, onCancelar }) {
    const [campos, setCampos] = useState(() => ({
        titular: inicial?.titular || '',
        cpf: inicial?.cpf || '',
        localizacao: inicial?.localizacao || '',
        falecido: inicial?.falecido || '',
        tipoNome: inicial?.tipoNome || '',
        valor: inicial?.valor == null ? '' : String(inicial.valor),
        vencimento: inicial?.vencimento || somarDias(hoje, 30),
        status: inicial?.status || 'pendente',
        obs: inicial?.obs || '',
    }));
    const [erro, setErro] = useState('');

    const alterar = (nome) => (evento) => {
        setCampos((atual) => ({ ...atual, [nome]: evento.target.value }));
    };

    const enviar = (evento) => {
        evento.preventDefault();
        const valor = Number(campos.valor);
        if (!campos.titular.trim()) return setErro('Informe o nome do titular ou responsável.');
        if (!campos.tipoNome.trim()) return setErro('Informe a descrição da cobrança.');
        if (!(valor > 0)) return setErro('Informe um valor maior que zero.');
        if (!campos.vencimento) return setErro('Informe a data de vencimento.');

        onSalvar({
            titular: campos.titular.trim(),
            cpf: campos.cpf,
            localizacao: campos.localizacao.trim(),
            falecido: campos.falecido.trim(),
            tipoNome: campos.tipoNome.trim(),
            valor,
            vencimento: campos.vencimento,
            status: campos.status,
            obs: campos.obs.trim(),
        });
    };

    return (
        <form onSubmit={enviar} className={styles.form}>
            <p>Preencha os dados da cobrança. Nenhum valor ou tipo é pré-cadastrado.</p>
            <h3 className={styles.sectionTitle}>Responsável e localização</h3>
            <div className={styles.formGrid}>
                <label className={styles.full}>Titular / responsável *
                    <input value={campos.titular} onChange={alterar('titular')} placeholder="Nome completo" autoFocus />
                </label>
                <label>CPF
                    <input
                        value={campos.cpf}
                        onChange={(evento) => setCampos((atual) => ({ ...atual, cpf: mascararCpf(evento.target.value) }))}
                        placeholder="000.000.000-00"
                        inputMode="numeric"
                    />
                </label>
                <label>Quadra e lote
                    <input value={campos.localizacao} onChange={alterar('localizacao')} placeholder="Opcional" />
                </label>
                <label className={styles.full}>Falecido(a) relacionado(a)
                    <input value={campos.falecido} onChange={alterar('falecido')} placeholder="Opcional" />
                </label>
            </div>
            <h3 className={styles.sectionTitle}>Dados da cobrança</h3>
            <div className={styles.formGrid}>
                <label className={styles.full}>Descrição da cobrança *
                    <input value={campos.tipoNome} onChange={alterar('tipoNome')} placeholder="Descreva a cobrança" />
                </label>
                <label>Valor (R$) *
                    <input type="number" min="0.01" step="0.01" value={campos.valor} onChange={alterar('valor')} />
                </label>
                <label>Vencimento *
                    <input type="date" value={campos.vencimento} onChange={alterar('vencimento')} />
                </label>
                <label>Status
                    <select value={campos.status} onChange={alterar('status')}>
                        <option value="pendente">Pendente</option>
                        <option value="paga">Paga</option>
                        <option value="isenta">Isenta</option>
                        <option value="cancelada">Cancelada</option>
                    </select>
                </label>
                <label className={styles.full}>Observações
                    <textarea rows="2" value={campos.obs} onChange={alterar('obs')} />
                </label>
            </div>
            {erro && <p className={styles.erro} role="alert">{erro}</p>}
            <footer className={styles.modalFooter}>
                <button type="button" className={styles.btnGhost} onClick={onCancelar}>Cancelar</button>
                <button type="submit" className={styles.btnPrimary}>
                    {inicial ? 'Salvar alterações' : 'Criar cobrança'}
                </button>
            </footer>
        </form>
    );
}

export default function AdminFinanceiro({ onLogout }) {
    const [hoje] = useState(hojeISO);
    const [cobrancas, setCobrancas] = useState(carregarCobrancas);
    const [busca, setBusca] = useState('');
    const [modal, setModal] = useState(null);
    const [aviso, setAviso] = useState('');
    const temporizadorAviso = useRef(null);

    useEffect(() => () => window.clearTimeout(temporizadorAviso.current), []);

    const mostrarAviso = (texto) => {
        setAviso(texto);
        window.clearTimeout(temporizadorAviso.current);
        temporizadorAviso.current = window.setTimeout(() => setAviso(''), 2800);
    };

    const gravarCobrancas = (lista) => {
        setCobrancas(lista);
        salvarCobrancas(lista);
    };

    const filtradas = useMemo(() => {
        const termo = busca.trim().toLocaleLowerCase('pt-BR');
        return cobrancas
            .filter((item) => !termo || [
                item.titular, item.falecido, item.localizacao, item.cpf, item.tipoNome, String(item.numero),
            ].some((campo) => String(campo || '').toLocaleLowerCase('pt-BR').includes(termo)))
            .sort((a, b) => String(b.emissao || '').localeCompare(String(a.emissao || '')) || b.numero - a.numero);
    }, [cobrancas, busca]);

    const cobrancaDoModal = modal?.id
        ? cobrancas.find((item) => item.id === modal.id)
        : null;

    const salvarCobranca = (dados) => {
        if (cobrancaDoModal) {
            gravarCobrancas(cobrancas.map((item) => (
                item.id === cobrancaDoModal.id ? { ...item, ...dados } : item
            )));
            mostrarAviso('Cobrança atualizada.');
        } else {
            const numero = cobrancas.reduce((maior, item) => Math.max(maior, Number(item.numero) || 0), 0) + 1;
            gravarCobrancas([...cobrancas, {
                id: novoId(),
                numero,
                emissao: hoje,
                ...dados,
            }]);
            mostrarAviso('Cobrança criada.');
        }
        setModal(null);
    };

    const excluirCobranca = () => {
        if (!cobrancaDoModal) return;
        gravarCobrancas(cobrancas.filter((item) => item.id !== cobrancaDoModal.id));
        setModal(null);
        mostrarAviso('Cobrança excluída.');
    };

    return (
        <div className={styles.layout}>
            <AdminSidebar onLogout={onLogout} />
            <main className={styles.main}>
                <header className={styles.pageHeader}>
                    <div className={styles.pageHeaderInner}>
                        <div>
                            <h1>Financeiro</h1>
                            <p className={styles.subtitulo}>Crie e gerencie cobranças para demonstração.</p>
                        </div>
                        <div className={styles.headerActions}>
                            <button type="button" className={styles.btnPrimary} onClick={() => setModal({ tipo: 'form' })}>
                                <Plus size={18} /> Nova cobrança
                            </button>
                        </div>
                    </div>
                </header>

                <div className={styles.content}>
                    <div className={styles.demoBanner} role="note">
                        <p>
                            As cobranças ficam salvas apenas neste navegador. Não há integração com pagamentos ou banco de dados.
                        </p>
                    </div>

                    <section className={styles.painel} aria-label="Cobranças cadastradas">
                        <h2>Cobranças cadastradas ({cobrancas.length})</h2>
                        <div className={styles.filtros}>
                            <div className={styles.busca}>
                                <Search size={17} aria-hidden="true" />
                                <input
                                    value={busca}
                                    onChange={(evento) => setBusca(evento.target.value)}
                                    placeholder="Buscar por responsável, descrição ou lote..."
                                    aria-label="Buscar cobranças"
                                />
                            </div>
                        </div>

                        {filtradas.length === 0 ? (
                            <div className={styles.vazio}>
                                <p>{busca ? 'Nenhuma cobrança corresponde à busca.' : 'Nenhuma cobrança cadastrada.'}</p>
                                {!busca && (
                                    <button type="button" className={styles.btnPrimary} onClick={() => setModal({ tipo: 'form' })}>
                                        <Plus size={17} /> Criar primeira cobrança
                                    </button>
                                )}
                            </div>
                        ) : (
                            <div className={styles.tabelaWrap}>
                                <table className={styles.tabela}>
                                    <thead>
                                        <tr>
                                            <th>Nº</th>
                                            <th>Responsável</th>
                                            <th>Descrição</th>
                                            <th>Vencimento</th>
                                            <th>Valor</th>
                                            <th>Status</th>
                                            <th aria-label="Ações" />
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filtradas.map((item) => {
                                            const situacao = situacaoDe(item, hoje);
                                            return (
                                                <tr key={item.id}>
                                                    <td data-label="Nº" className={styles.numero}>{String(item.numero).padStart(4, '0')}</td>
                                                    <td data-label="Responsável">
                                                        <strong>{item.titular}</strong>
                                                        <small>{[item.localizacao, item.falecido].filter(Boolean).join(' · ') || '—'}</small>
                                                    </td>
                                                    <td data-label="Descrição">{item.tipoNome}</td>
                                                    <td data-label="Vencimento">{dataBR(item.vencimento)}</td>
                                                    <td data-label="Valor" className={styles.valor}>{moeda.format(item.valor)}</td>
                                                    <td data-label="Status">
                                                        <span className={`${styles.selo} ${styles[`selo_${situacao}`]}`}>
                                                            {ROTULO_STATUS[situacao]}
                                                        </span>
                                                    </td>
                                                    <td data-label="Ações" className={styles.acoes}>
                                                        <button
                                                            type="button"
                                                            className={styles.iconBtn}
                                                            aria-label={`Editar cobrança ${item.numero}`}
                                                            onClick={() => setModal({ tipo: 'form', id: item.id })}
                                                        >
                                                            <Edit size={17} />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            className={styles.iconBtn}
                                                            aria-label={`Excluir cobrança ${item.numero}`}
                                                            onClick={() => setModal({ tipo: 'excluir', id: item.id })}
                                                        >
                                                            <Trash2 size={17} />
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </div>
            </main>

            {aviso && <div className={styles.aviso} role="status">{aviso}</div>}

            {modal?.tipo === 'form' && (
                <Modal
                    titulo={cobrancaDoModal ? 'Editar cobrança' : 'Nova cobrança'}
                    onClose={() => setModal(null)}
                >
                    <FormCobranca
                        inicial={cobrancaDoModal}
                        hoje={hoje}
                        onSalvar={salvarCobranca}
                        onCancelar={() => setModal(null)}
                    />
                </Modal>
            )}

            {modal?.tipo === 'excluir' && cobrancaDoModal && (
                <Modal titulo="Excluir cobrança" onClose={() => setModal(null)} largura={440}>
                    <div className={styles.form}>
                        <p>Excluir a cobrança de <strong>{cobrancaDoModal.titular}</strong> ({cobrancaDoModal.tipoNome})?</p>
                        <footer className={styles.modalFooter}>
                            <button type="button" className={styles.btnGhost} onClick={() => setModal(null)}>Cancelar</button>
                            <button type="button" className={styles.btnPerigo} onClick={excluirCobranca}>Excluir</button>
                        </footer>
                    </div>
                </Modal>
            )}
        </div>
    );
}
