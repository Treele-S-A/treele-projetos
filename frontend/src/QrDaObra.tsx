/** QR Code do projeto para a parede da obra, na página do documento (TREELE,
 *  16/12/2026). A equipe de obra e os coordenadores baixam a folha A4 para
 *  imprimir; o coordenador vê o registro de acessos (com a localização) e
 *  cancela o QR quando a folha "foge". Ver backend/app/api/qr.py. */

import { useEffect, useState } from "react";
import { api, ErroApi, formatarData, lerToken } from "./api";
import { Aviso } from "./componentes";

interface Qr {
  url: string;
  criado_em: string;
  criado_por: string | null;
  pode_cancelar: boolean;
}

interface Acesso {
  id: number;
  criado_em: string;
  revisao: string | null;
  latitude: number;
  longitude: number;
  precisao: number | null;
  distancia: number | null;
  situacao: "dentro" | "fora" | "imprecisa" | "sem_obra";
  dispositivo: string | null;
}

const SITUACAO: Record<Acesso["situacao"], string> = {
  dentro: "Na obra",
  fora: "Fora da obra",
  imprecisa: "Localização imprecisa",
  sem_obra: "Obra sem localização",
};

function metros(m: number | null) {
  if (m === null) return "—";
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}

export default function QrDaObra({ documentoId, codigo, coordenador }: { documentoId: number; codigo: string; coordenador: boolean }) {
  const [qr, setQr] = useState<Qr | null | undefined>(undefined);
  const [gerando, setGerando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [acessos, setAcessos] = useState<{ itens: Acesso[]; total: number; obra_tem_localizacao: boolean } | null>(null);
  const [verAcessos, setVerAcessos] = useState(window.location.hash === "#acessos-qr");

  useEffect(() => {
    api.get<Qr | null>(`/documentos/${documentoId}/qr`).then(setQr, () => setQr(null));
  }, [documentoId]);

  useEffect(() => {
    if (!verAcessos || !coordenador) return;
    api
      .get<{ itens: Acesso[]; total: number; obra_tem_localizacao: boolean }>(`/documentos/${documentoId}/qr/acessos?por_pagina=100`)
      .then(setAcessos)
      .catch((ex) => setErro(ex instanceof ErroApi ? ex.message : "Não foi possível carregar os acessos."));
  }, [verAcessos, coordenador, documentoId, qr?.url]);

  async function baixarFolha() {
    setGerando(true);
    setErro(null);
    setOk(null);
    try {
      const r = await fetch(`${api.base}/documentos/${documentoId}/qr/pdf`, {
        headers: { Authorization: `Bearer ${lerToken()}` },
      });
      if (!r.ok) throw new Error(String(r.status));
      const url = URL.createObjectURL(await r.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `QR Code - ${codigo}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setQr(await api.get<Qr | null>(`/documentos/${documentoId}/qr`));
    } catch {
      setErro("Não foi possível gerar a folha do QR Code.");
    } finally {
      setGerando(false);
    }
  }

  async function cancelar() {
    if (
      !window.confirm(
        "Cancelar este QR Code?\n\nAs folhas já impressas param de abrir o projeto na hora. Um QR novo é gerado: baixe a folha nova e troque a da parede.",
      )
    )
      return;
    setErro(null);
    try {
      setQr(await api.post<Qr>(`/documentos/${documentoId}/qr/cancelar`));
      setOk("QR Code cancelado. Baixe a folha nova e troque a que está na parede.");
    } catch (ex) {
      setErro(ex instanceof ErroApi ? ex.message : "Não foi possível cancelar o QR Code.");
    }
  }

  return (
    <div className="folha" id="acessos-qr">
      <div className="folha-titulo">
        <strong>QR Code para a obra</strong>
        <span className="silencioso" style={{ fontSize: 12 }}>
          Folha A4 para colar na parede: abre sempre a revisão liberada vigente, sem login
        </span>
      </div>
      <div className="folha-corpo">
        {erro && <Aviso tom="erro">{erro}</Aviso>}
        {ok && <Aviso tom="ok">{ok}</Aviso>}
        <div className="linha" style={{ gap: 8, flexWrap: "wrap" }}>
          <button className="botao" onClick={baixarFolha} disabled={gerando || qr === undefined}>
            {gerando ? "Gerando…" : "Baixar folha para imprimir"}
          </button>
          {coordenador && qr && (
            <>
              <button className="botao secundario" onClick={() => setVerAcessos((v) => !v)}>
                {verAcessos ? "Esconder acessos" : "Ver acessos"}
              </button>
              <button className="botao secundario perigo" onClick={cancelar}>
                Cancelar este QR e gerar outro
              </button>
            </>
          )}
        </div>
        <p className="silencioso" style={{ fontSize: 12.5, margin: "8px 0 0" }}>
          {qr
            ? `QR valendo desde ${formatarData(qr.criado_em)}${qr.criado_por ? `, gerado por ${qr.criado_por}` : ""}. Imprimir de novo traz o mesmo código.`
            : "Ainda não há QR Code para este projeto: ele é criado ao baixar a folha."}{" "}
          Quem escaneia vê o projeto no celular, sem poder baixar, com marca d'água, e só depois de permitir a
          localização.
        </p>

        {coordenador && verAcessos && acessos && (
          <div style={{ marginTop: 12 }}>
            {!acessos.obra_tem_localizacao && (
              <Aviso tom="atencao">
                A obra ainda não tem localização nas configurações: os acessos ficam registrados, mas sem a distância e
                sem o aviso de acesso longe da obra.
              </Aviso>
            )}
            {acessos.itens.length === 0 ? (
              <p className="silencioso" style={{ margin: 0 }}>Ninguém abriu o projeto pelo QR Code ainda.</p>
            ) : (
              <div className="tabela-rolagem">
                <table className="tabela">
                  <thead>
                    <tr>
                      <th>Quando</th>
                      <th>Revisão</th>
                      <th>Onde</th>
                      <th>Distância da obra</th>
                      <th>Aparelho</th>
                    </tr>
                  </thead>
                  <tbody>
                    {acessos.itens.map((a) => (
                      <tr key={a.id}>
                        <td className="mono" style={{ fontSize: 12, whiteSpace: "nowrap" }}>
                          {formatarData(a.criado_em)}
                          <div className="silencioso">nº {a.id}</div>
                        </td>
                        <td>{a.revisao ? `R${a.revisao}` : "—"}</td>
                        <td>
                          <span className={`situacao-qr ${a.situacao}`}>{SITUACAO[a.situacao]}</span>{" "}
                          <a
                            href={`https://www.google.com/maps?q=${a.latitude},${a.longitude}`}
                            target="_blank"
                            rel="noreferrer noopener"
                          >
                            ver no mapa
                          </a>
                        </td>
                        <td>
                          {metros(a.distancia)}
                          {a.precisao !== null && <div className="silencioso" style={{ fontSize: 11.5 }}>± {metros(a.precisao)}</div>}
                        </td>
                        <td className="silencioso" style={{ fontSize: 12.5 }}>{a.dispositivo ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="silencioso" style={{ fontSize: 12, margin: "6px 0 0" }}>
              {acessos.total} acesso{acessos.total === 1 ? "" : "s"} nos últimos 12 meses. Acesso a mais de 2 km da
              obra avisa os coordenadores no sininho, uma vez por dia.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
