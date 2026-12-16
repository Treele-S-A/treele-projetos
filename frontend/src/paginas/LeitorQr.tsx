/** Leitor do projeto aberto pelo QR Code da obra (TREELE, 16/12/2026).
 *
 *  Sem login. Pede a localização do celular antes de tudo (sem ela o projeto
 *  não abre), mostra sempre a revisão liberada vigente e desenha as páginas
 *  com o pdf.js, sem botão de baixar, com a marca d'água do acesso em cada
 *  página. O endereço do PDF que o servidor devolve vale poucos minutos. Ver
 *  backend/app/api/qr.py. */

import { useEffect, useRef, useState } from "react";
import { GlobalWorkerOptions, getDocument, type PDFDocumentProxy } from "pdfjs-dist/legacy/build/pdf.mjs";
import trabalhador from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import { api } from "../api";

GlobalWorkerOptions.workerSrc = trabalhador;

interface Cabecalho {
  obra: string;
  documento: string;
  titulo: string | null;
  disciplina: string;
}

interface Aberto extends Cabecalho {
  revisao: string;
  liberada_em: string | null;
  acesso: number;
  marca: string;
  pdf: string;
}

type Etapa =
  | { tipo: "inicio" }
  | { tipo: "localizando" }
  | { tipo: "negado" }
  | { tipo: "sem_gps"; motivo: string }
  | { tipo: "carregando" }
  | { tipo: "pronto"; dados: Aberto }
  | { tipo: "erro"; texto: string };

/** O maior canvas que celular aguenta sem travar (o iPhone corta em ~16 M px). */
const PIXELS_MAXIMOS = 12_000_000;
const ZOOMS = [1, 1.5, 2, 3, 4];

async function pedir<T>(caminho: string, corpo?: unknown): Promise<T> {
  const r = await fetch(`${api.base}${caminho}`, {
    method: corpo ? "POST" : "GET",
    headers: corpo ? { "Content-Type": "application/json" } : undefined,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) {
    let texto = "Não foi possível abrir o projeto agora. Tente de novo em instantes.";
    try {
      const j = await r.json();
      if (typeof j.detail === "string") texto = j.detail;
    } catch {
      // resposta sem corpo
    }
    throw new Error(texto);
  }
  return r.json();
}

function ehIphone() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/** A marca d'água: o texto do acesso, repetido na diagonal sobre a página. */
function marcar(ctx: CanvasRenderingContext2D, largura: number, altura: number, texto: string) {
  const tamanho = Math.max(14, Math.round(Math.min(largura, altura) / 28));
  ctx.save();
  ctx.font = `600 ${tamanho}px sans-serif`;
  ctx.fillStyle = "rgba(160, 30, 30, 0.16)";
  ctx.translate(largura / 2, altura / 2);
  ctx.rotate(-Math.PI / 7);
  const passoX = ctx.measureText(texto).width + tamanho * 4;
  const passoY = tamanho * 6;
  const alcance = Math.hypot(largura, altura);
  for (let y = -alcance; y < alcance; y += passoY) {
    const desloca = (Math.round(y / passoY) % 2) * (passoX / 2);
    for (let x = -alcance - desloca; x < alcance; x += passoX) ctx.fillText(texto, x, y);
  }
  ctx.restore();
}

export default function LeitorQr({ token }: { token: string }) {
  const [cabecalho, setCabecalho] = useState<Cabecalho | null>(null);
  const [etapa, setEtapa] = useState<Etapa>({ tipo: "inicio" });

  useEffect(() => {
    document.title = "Projeto na obra · Treèle";
    pedir<Cabecalho>(`/publico/qr/${encodeURIComponent(token)}`)
      .then(setCabecalho)
      .catch((e) => setEtapa({ tipo: "erro", texto: e.message }));
  }, [token]);

  function localizar() {
    if (!("geolocation" in navigator)) {
      setEtapa({ tipo: "sem_gps", motivo: "Este navegador não informa a localização. Abra o link no Chrome ou no Safari." });
      return;
    }
    setEtapa({ tipo: "localizando" });
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setEtapa({ tipo: "carregando" });
        try {
          const dados = await pedir<Aberto>(`/publico/qr/${encodeURIComponent(token)}/abrir`, {
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            precisao: pos.coords.accuracy,
          });
          setEtapa({ tipo: "pronto", dados });
        } catch (e) {
          setEtapa({ tipo: "erro", texto: e instanceof Error ? e.message : "Não foi possível abrir o projeto." });
        }
      },
      (erro) => {
        if (erro.code === erro.PERMISSION_DENIED) setEtapa({ tipo: "negado" });
        else
          setEtapa({
            tipo: "sem_gps",
            motivo:
              "O celular não conseguiu a localização. Confira se a localização (GPS) está ligada e tente de novo, de preferência perto de uma janela ou fora da construção.",
          });
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 },
    );
  }

  return (
    <div className="leitor-qr">
      <header className="leitor-qr-topo">
        <img src="/simbolo-treele.png" alt="" />
        <span>
          <strong>Treèle Projetos</strong>
          <small>Projeto na obra</small>
        </span>
      </header>

      {cabecalho && (
        <section className="leitor-qr-projeto">
          <span className="leitor-qr-obra">{cabecalho.obra}</span>
          <strong className="mono">{cabecalho.documento}</strong>
          {cabecalho.titulo && <span>{cabecalho.titulo}</span>}
          <small>{cabecalho.disciplina}</small>
          {etapa.tipo === "pronto" && (
            <span className="leitor-qr-vigente">
              Revisão R{etapa.dados.revisao} · vigente
              {etapa.dados.liberada_em &&
                `, liberada em ${new Date(etapa.dados.liberada_em).toLocaleDateString("pt-BR")}`}
            </span>
          )}
        </section>
      )}

      {etapa.tipo === "inicio" && cabecalho && (
        <section className="leitor-qr-cartao">
          <p>
            Para abrir o projeto, a Treèle registra a <b>localização</b> e o <b>horário</b> deste acesso. O celular vai
            pedir sua permissão.
          </p>
          <button className="leitor-qr-botao" onClick={localizar}>
            Ver o projeto
          </button>
        </section>
      )}
      {etapa.tipo === "localizando" && <p className="leitor-qr-espera">Pegando a localização do celular…</p>}
      {etapa.tipo === "carregando" && <p className="leitor-qr-espera">Abrindo o projeto…</p>}
      {etapa.tipo === "negado" && (
        <section className="leitor-qr-cartao">
          <p>
            <b>O projeto só abre com a localização permitida.</b>
          </p>
          {ehIphone() ? (
            <ol>
              <li>Abra <b>Ajustes → Privacidade e Segurança → Serviços de Localização</b> e deixe ligado.</li>
              <li>Na mesma tela, toque em <b>Safari (Sites)</b> e escolha <b>Ao Usar o App</b>.</li>
              <li>Volte aqui e toque em “Tentar de novo”. Se perguntar, toque em <b>Permitir</b>.</li>
            </ol>
          ) : (
            <ol>
              <li>Toque no <b>cadeado</b> (ou nos três pontinhos) ao lado do endereço, no alto da tela.</li>
              <li>Em <b>Permissões → Localização</b>, escolha <b>Permitir</b>.</li>
              <li>Confira se a localização do celular está ligada e toque em “Tentar de novo”.</li>
            </ol>
          )}
          <button className="leitor-qr-botao" onClick={localizar}>
            Tentar de novo
          </button>
        </section>
      )}
      {etapa.tipo === "sem_gps" && (
        <section className="leitor-qr-cartao">
          <p>{etapa.motivo}</p>
          <button className="leitor-qr-botao" onClick={localizar}>
            Tentar de novo
          </button>
        </section>
      )}
      {etapa.tipo === "erro" && (
        <section className="leitor-qr-cartao erro">
          <p>{etapa.texto}</p>
        </section>
      )}
      {etapa.tipo === "pronto" && <Paginas dados={etapa.dados} />}
    </div>
  );
}

function Paginas({ dados }: { dados: Aberto }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [zoom, setZoom] = useState(0);
  const area = useRef<HTMLDivElement>(null);

  // O arquivo vem inteiro para a memória; nunca vira link nem arquivo salvo.
  useEffect(() => {
    let vivo = true;
    let aberto: PDFDocumentProxy | null = null;
    (async () => {
      try {
        const r = await fetch(dados.pdf);
        if (!r.ok) throw new Error();
        const bytes = new Uint8Array(await r.arrayBuffer());
        aberto = await getDocument({ data: bytes, isEvalSupported: false }).promise;
        if (vivo) setPdf(aberto);
      } catch {
        if (vivo) setErro("Não foi possível carregar o projeto. Feche e escaneie o QR Code de novo.");
      }
    })();
    return () => {
      vivo = false;
      void aberto?.destroy();
    };
  }, [dados.pdf]);

  if (erro) return <section className="leitor-qr-cartao erro"><p>{erro}</p></section>;
  if (!pdf) return <p className="leitor-qr-espera">Carregando as páginas…</p>;

  return (
    <>
      <div className="leitor-qr-zoom">
        <button onClick={() => setZoom((z) => Math.max(0, z - 1))} disabled={zoom === 0} aria-label="Diminuir">
          −
        </button>
        <span>{Math.round(ZOOMS[zoom] * 100)}%</span>
        <button onClick={() => setZoom((z) => Math.min(ZOOMS.length - 1, z + 1))} disabled={zoom === ZOOMS.length - 1} aria-label="Aumentar">
          +
        </button>
      </div>
      <div
        className="leitor-qr-paginas"
        ref={area}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      >
        {Array.from({ length: pdf.numPages }, (_, i) => (
          <Pagina key={i} pdf={pdf} numero={i + 1} zoom={ZOOMS[zoom]} marca={dados.marca} area={area} />
        ))}
      </div>
      <p className="leitor-qr-rodape">{dados.marca}</p>
    </>
  );
}

function Pagina({
  pdf,
  numero,
  zoom,
  marca,
  area,
}: {
  pdf: PDFDocumentProxy;
  numero: number;
  zoom: number;
  marca: string;
  area: React.RefObject<HTMLDivElement>;
}) {
  const tela = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelado = false;
    let tarefa: { cancel: () => void } | null = null;
    (async () => {
      const pagina = await pdf.getPage(numero);
      if (cancelado || !tela.current) return;
      const larguraCss = (area.current?.clientWidth ?? window.innerWidth) * zoom;
      const base = pagina.getViewport({ scale: 1 });
      let escala = (larguraCss / base.width) * Math.min(3, window.devicePixelRatio || 1);
      const pixels = base.width * base.height * escala * escala;
      if (pixels > PIXELS_MAXIMOS) escala *= Math.sqrt(PIXELS_MAXIMOS / pixels);
      const vista = pagina.getViewport({ scale: escala });
      const canvas = tela.current;
      canvas.width = Math.floor(vista.width);
      canvas.height = Math.floor(vista.height);
      canvas.style.width = `${larguraCss}px`;
      canvas.style.height = `${(larguraCss * vista.height) / vista.width}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const render = pagina.render({ canvasContext: ctx, viewport: vista });
      tarefa = render;
      try {
        await render.promise;
      } catch {
        return; // cancelada por um zoom novo
      }
      if (!cancelado) marcar(ctx, canvas.width, canvas.height, marca);
    })();
    return () => {
      cancelado = true;
      tarefa?.cancel();
    };
  }, [pdf, numero, zoom, marca, area]);

  return <canvas ref={tela} className="leitor-qr-pagina" aria-label={`Página ${numero}`} />;
}
