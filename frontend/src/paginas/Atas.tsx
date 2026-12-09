import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, ErroApi, formatarData, lerToken, type AtaLinha, type Pagina } from "../api";
import { Aviso, Carregando, Vazio } from "../componentes";
import { useSessao } from "../sessao";

type Filtro = "todas" | "conforme" | "nao_conforme";

const FILTROS: Array<[Filtro, string]> = [
  ["todas", "Todas"],
  ["conforme", "Conformes"],
  ["nao_conforme", "Não conformes"],
];

/** As atas de análise crítica (PRO-FL-005) das obras da pessoa (TREELE,
 *  29/10/2026): o registro que o SIAC pede de cada liberação. */
export default function Atas() {
  const { obras, disciplinas } = useSessao();
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [obraId, setObraId] = useState("");
  const [disciplinaId, setDisciplinaId] = useState("");
  const [busca, setBusca] = useState("");
  const [buscaAplicada, setBuscaAplicada] = useState("");
  const [pagina, setPagina] = useState(1);
  const [dados, setDados] = useState<Pagina<AtaLinha> | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    let vivo = true;
    setDados(null);
    setErro(null);
    const p = new URLSearchParams({ pagina: String(pagina), por_pagina: "50" });
    if (filtro !== "todas") p.set("resultado", filtro);
    if (obraId) p.set("obra_id", obraId);
    if (disciplinaId) p.set("disciplina_id", disciplinaId);
    if (buscaAplicada) p.set("busca", buscaAplicada);
    api
      .get<Pagina<AtaLinha>>(`/atas?${p}`)
      .then((r) => vivo && setDados(r))
      .catch((ex) => vivo && setErro(ex instanceof ErroApi ? ex.message : "Não foi possível carregar as atas."));
    return () => {
      vivo = false;
    };
  }, [filtro, obraId, disciplinaId, buscaAplicada, pagina]);

  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.total / dados.por_pagina)) : 1;

  return (
    <>
      <div className="cabecalho-area">
        <div>
          <span className="rotulo">Análise crítica · PRO-FL-005</span>
          <h1>Atas de análise crítica</h1>
        </div>
        <button
          className="botao secundario"
          onClick={() => setExportando(true)}
          title="PDF com os itens do PRO-FL-005 das disciplinas escolhidas, para anexar ao contrato do projetista"
        >
          Exportar requisitos
        </button>
      </div>
      {exportando && <ExportarRequisitos aoFechar={() => setExportando(false)} />}

      <div className="folha">
        <div className="folha-corpo">
          <div className="filtros-solicitacoes">
            <div className="seletor-visao" role="group" aria-label="Resultado">
              {FILTROS.map(([valor, rotulo]) => (
                <button
                  key={valor}
                  className={filtro === valor ? "ativo" : ""}
                  onClick={() => {
                    setFiltro(valor);
                    setPagina(1);
                  }}
                >
                  {rotulo}
                </button>
              ))}
            </div>
            <label className="campo">
              <span className="rotulo">Obra</span>
              <select
                value={obraId}
                onChange={(e) => {
                  setObraId(e.target.value);
                  setPagina(1);
                }}
              >
                <option value="">Todas</option>
                {obras.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.codigo} · {o.nome}
                  </option>
                ))}
              </select>
            </label>
            <label className="campo">
              <span className="rotulo">Disciplina</span>
              <select
                value={disciplinaId}
                onChange={(e) => {
                  setDisciplinaId(e.target.value);
                  setPagina(1);
                }}
              >
                <option value="">Todas</option>
                {disciplinas.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.codigo} · {d.nome}
                  </option>
                ))}
              </select>
            </label>
            <form
              className="campo"
              onSubmit={(e) => {
                e.preventDefault();
                setBuscaAplicada(busca.trim());
                setPagina(1);
              }}
            >
              <span className="rotulo">Documento</span>
              <input
                type="search"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                onBlur={() => {
                  if (busca.trim() === buscaAplicada) return;
                  setBuscaAplicada(busca.trim());
                  setPagina(1);
                }}
                placeholder="Ex.: UNO-HID-PE-001"
              />
            </form>
          </div>
        </div>

        {erro && (
          <div className="folha-corpo">
            <Aviso tom="erro">{erro}</Aviso>
          </div>
        )}
        {dados === null && !erro && <Carregando texto="Buscando as atas" />}
        {dados && dados.itens.length === 0 && (
          <Vazio titulo="Nenhuma ata aqui">
            As atas nascem ao liberar revisões para obra: o checklist de análise crítica é preenchido antes.
          </Vazio>
        )}
        {dados && dados.itens.length > 0 && (
          <div className="tabela-rolagem">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Ata</th>
                  <th>Obra</th>
                  <th>Disciplina</th>
                  <th>Revisões</th>
                  <th>Resultado</th>
                  <th>Por</th>
                  <th>Data</th>
                </tr>
              </thead>
              <tbody>
                {dados.itens.map((a) => (
                  <tr key={a.id}>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <Link className="link-doc mono" to={`/atas/${a.id}`}>
                        {a.codigo}
                      </Link>
                    </td>
                    <td>{a.obra}</td>
                    <td>{a.disciplina}</td>
                    <td className="titulo-lista mono" style={{ whiteSpace: "nowrap" }} title={a.revisoes.map((r) => `${r.documento} R${r.revisao}`).join("\n")}>
                      {a.revisoes.length === 1
                        ? `${a.revisoes[0].documento} R${a.revisoes[0].revisao}`
                        : `${a.revisoes[0].documento} R${a.revisoes[0].revisao} e mais ${a.revisoes.length - 1}`}
                    </td>
                    <td>
                      <span className={`resultado-ata ${a.resultado}`}>
                        {a.resultado === "conforme" ? "Conforme" : `Não conforme (${a.nao_conformes})`}
                      </span>
                    </td>
                    <td>{a.criada_por ?? "—"}</td>
                    <td className="mono" style={{ whiteSpace: "nowrap" }}>
                      {formatarData(a.criada_em)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {dados && totalPaginas > 1 && (
          <div className="folha-corpo linha" style={{ gap: 8 }}>
            <button className="botao secundario pequeno" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>
              Anterior
            </button>
            <span className="silencioso" style={{ fontSize: 12.5 }}>
              Página {pagina} de {totalPaginas} · {dados.total} atas
            </span>
            <button
              className="botao secundario pequeno"
              disabled={pagina >= totalPaginas}
              onClick={() => setPagina(pagina + 1)}
            >
              Próxima
            </button>
          </div>
        )}
      </div>
    </>
  );
}

interface DisciplinaRequisitos {
  codigo: string;
  nome: string;
  blocos: string[];
  itens: number;
}

/** Requisitos do PRO-FL-005 por disciplina em PDF (TREELE, 09/12/2026): o que
 *  a análise crítica confere, para anexar ao contrato do projetista externo. */
function ExportarRequisitos({ aoFechar }: { aoFechar: () => void }) {
  const [lista, setLista] = useState<DisciplinaRequisitos[] | null>(null);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    api
      .get<DisciplinaRequisitos[]>("/atas/requisitos")
      .then(setLista)
      .catch((ex) => {
        setErro(ex instanceof ErroApi ? ex.message : "Não foi possível carregar as disciplinas.");
        setLista([]);
      });
  }, []);

  function marcar(codigo: string, sim: boolean) {
    const nova = new Set(marcadas);
    if (sim) nova.add(codigo);
    else nova.delete(codigo);
    setMarcadas(nova);
  }

  async function exportar() {
    if (!marcadas.size || !lista) return;
    const codigos = lista.filter((d) => marcadas.has(d.codigo)).map((d) => d.codigo);
    setGerando(true);
    setErro(null);
    try {
      const r = await fetch(`${api.base}/atas/requisitos/pdf?disciplinas=${codigos.join(",")}`, {
        headers: { Authorization: `Bearer ${lerToken()}` },
      });
      if (!r.ok) throw new Error(String(r.status));
      const url = URL.createObjectURL(await r.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `Requisitos de projeto - ${codigos.join("-")}.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      aoFechar();
    } catch {
      setErro("Não foi possível gerar o PDF dos requisitos.");
    } finally {
      setGerando(false);
    }
  }

  return (
    <div className="fundo-modal" onMouseDown={(e) => e.target === e.currentTarget && !gerando && aoFechar()}>
      <div className="modal-ata modal-requisitos" role="dialog" aria-modal="true" aria-labelledby="titulo-requisitos">
        <header className="modal-ata-topo">
          <div>
            <span className="rotulo">PRO-FL-005</span>
            <h2 id="titulo-requisitos" className="titulo-secao" style={{ margin: "2px 0 0" }}>
              Exportar requisitos de projeto
            </h2>
            <p className="silencioso" style={{ fontSize: 12.5, margin: "4px 0 0" }}>
              Os itens que a análise crítica confere, para anexar ao contrato do projetista. A representação gráfica,
              que vale para todas, sai uma vez no começo.
            </p>
          </div>
          <button className="botao secundario pequeno" onClick={aoFechar} disabled={gerando}>
            Fechar
          </button>
        </header>
        <div className="modal-ata-corpo">
          {lista === null ? (
            <Carregando texto="Buscando as disciplinas" />
          ) : (
            <ul className="lista-requisitos">
              {lista.map((d) => (
                <li key={d.codigo}>
                  <label className="opcao-aviso">
                    <input
                      type="checkbox"
                      checked={marcadas.has(d.codigo)}
                      disabled={gerando}
                      onChange={(e) => marcar(d.codigo, e.target.checked)}
                    />
                    <span>
                      <span className="mono" style={{ fontWeight: 600 }}>{d.codigo}</span> · {d.nome}
                      <span className="silencioso">
                        {" "}
                        — {d.blocos.join(" + ")}, {d.itens} itens
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className="silencioso" style={{ fontSize: 12, margin: "8px 0 0" }}>
            As demais disciplinas (gás, climatização, incêndio…) não têm bloco próprio na planilha: para elas valem só
            os itens de representação gráfica.
          </p>
          {erro && <Aviso tom="erro">{erro}</Aviso>}
        </div>
        <footer className="modal-ata-rodape">
          <div className="linha" style={{ gap: 8 }}>
            <button className="botao" disabled={!marcadas.size || gerando} onClick={exportar}>
              {gerando
                ? "Gerando…"
                : marcadas.size > 1
                  ? `Exportar PDF (${marcadas.size} disciplinas)`
                  : "Exportar PDF"}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
