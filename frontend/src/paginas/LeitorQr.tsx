/** Leitor do projeto aberto pelo QR Code da obra (TREELE, 16/12/2026).
 *
 *  Sem login. Pede a localização do celular antes de tudo (sem ela o projeto
 *  não abre), mostra sempre a revisão liberada vigente e desenha as páginas
 *  com o pdf.js, sem botão de baixar, com a marca d'água do acesso em cada
 *  página. O endereço do PDF que o servidor devolve vale poucos minutos. Ver
 *  backend/app/api/qr.py.
 *
 *  O projeto ocupa a tela inteira e amplia com pinça, arrasta com um dedo e
 *  aproxima com toque duplo (16/12/2026). Durante o gesto a página só muda de
 *  escala; quando o dedo para, o trecho visível é redesenhado na resolução da
 *  ampliação, então dá para ler cota de prancha A0 na tela do celular. */

import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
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

/** Pixels de cada página inteira (a camada de baixo, que acompanha o gesto). */
const PIXELS_BASE = 4_000_000;
/** Pixels do trecho ampliado. Celular trava com canvas grande demais. */
const PIXELS_DETALHE = 8_000_000;
/** Espaço entre páginas, em px da tela com o projeto ajustado à largura. */
const VAO = 8;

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

/** A marca d'água: o texto do acesso, repetido na diagonal sobre a página.
 *  Medidas no tamanho da página ajustada à tela, para a página inteira e o
 *  trecho ampliado desenharem a marca no mesmo lugar. */
function marcar(ctx: CanvasRenderingContext2D, largura: number, altura: number, texto: string) {
  const tamanho = Math.max(8, Math.min(largura, altura) / 30);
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

/** Solta a memória do canvas na hora (o Safari do iPhone segura se não). */
function soltar(c: HTMLCanvasElement | null) {
  if (!c) return;
  c.width = 0;
  c.height = 0;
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

  if (etapa.tipo === "pronto") return <Tela dados={etapa.dados} />;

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
    </div>
  );
}

/* ------------------------------------------------------------- tela cheia */

interface Tamanho {
  w: number;
  h: number;
}

function Tela({ dados }: { dados: Aberto }) {
  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [tamanhos, setTamanhos] = useState<Tamanho[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pagina, setPagina] = useState(1);
  const [info, setInfo] = useState(false);
  const [cheia, setCheia] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const podeTelaCheia = typeof document !== "undefined" && !!document.fullscreenEnabled && !ehIphone();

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
        const t: Tamanho[] = [];
        for (let i = 1; i <= aberto.numPages; i++) {
          const v = (await aberto.getPage(i)).getViewport({ scale: 1 });
          t.push({ w: v.width, h: v.height });
        }
        if (vivo) {
          setPdf(aberto);
          setTamanhos(t);
        }
      } catch {
        if (vivo) setErro("Não foi possível carregar o projeto. Feche e escaneie o QR Code de novo.");
      }
    })();
    return () => {
      vivo = false;
      void aberto?.destroy();
    };
  }, [dados.pdf]);

  // A página não rola nem amplia por conta própria: quem amplia é o leitor.
  useEffect(() => {
    const html = document.documentElement;
    const antes = [html.style.overflow, document.body.style.overflow];
    html.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    const bloquear = (e: Event) => e.preventDefault();
    document.addEventListener("gesturestart", bloquear);
    document.addEventListener("gesturechange", bloquear);
    const mudou = () => setCheia(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", mudou);
    return () => {
      html.style.overflow = antes[0];
      document.body.style.overflow = antes[1];
      document.removeEventListener("gesturestart", bloquear);
      document.removeEventListener("gesturechange", bloquear);
      document.removeEventListener("fullscreenchange", mudou);
    };
  }, []);

  function alternarTelaCheia() {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void raiz.current?.requestFullscreen().catch(() => undefined);
  }

  const liberada = dados.liberada_em ? new Date(dados.liberada_em).toLocaleDateString("pt-BR") : null;

  return (
    <div className="leitor-tela" ref={raiz} onContextMenu={(e) => e.preventDefault()}>
      <header className="leitor-tela-barra">
        <img src="/simbolo-treele.png" alt="" />
        <span className="leitor-tela-id">
          <strong className="mono">{dados.documento}</strong>
          <small>R{dados.revisao} · vigente</small>
        </span>
        {tamanhos && tamanhos.length > 1 && (
          <span className="leitor-tela-pag" aria-label="Página">
            {pagina}/{tamanhos.length}
          </span>
        )}
        {podeTelaCheia && (
          <button onClick={alternarTelaCheia} aria-label={cheia ? "Sair da tela cheia" : "Tela cheia"}>
            {cheia ? "✕" : "⛶"}
          </button>
        )}
        <button onClick={() => setInfo((v) => !v)} aria-label="Sobre este projeto" aria-expanded={info}>
          i
        </button>
      </header>

      <div className="leitor-tela-corpo">
        {erro ? (
          <p className="leitor-tela-aviso">{erro}</p>
        ) : pdf && tamanhos ? (
          <Visualizador pdf={pdf} tamanhos={tamanhos} marca={dados.marca} aoMudarPagina={setPagina} />
        ) : (
          <p className="leitor-tela-aviso">Carregando o projeto…</p>
        )}

        {info && (
          <section className="leitor-tela-info" onPointerDown={(e) => e.stopPropagation()}>
            <span className="leitor-qr-obra">{dados.obra}</span>
            <strong className="mono">{dados.documento}</strong>
            {dados.titulo && <span>{dados.titulo}</span>}
            <small>{dados.disciplina}</small>
            <span className="leitor-qr-vigente">
              Revisão R{dados.revisao} · vigente{liberada && `, liberada em ${liberada}`}
            </span>
            <p>{dados.marca}</p>
            <button className="leitor-qr-botao" onClick={() => setInfo(false)}>
              Voltar ao projeto
            </button>
          </section>
        )}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- visualizador */

/** Escala s e deslocamento (x, y) da folha na tela, em px. Com s = 1 a página
 *  ocupa a largura da tela; abaixo de 1 só quando ela não cabe de altura
 *  (celular deitado), para dar para ver a prancha inteira. */
interface Vista {
  s: number;
  x: number;
  y: number;
}

/** A vista em que o dedo parou, com o tamanho da tela: é dela que sai o
 *  trecho redesenhado em alta resolução. */
interface Quadro extends Vista {
  vw: number;
  vh: number;
}

type Gesto =
  | { tipo: "arrasto"; ultimo: { x: number; y: number } }
  | { tipo: "pinca"; d: number; m: { x: number; y: number } };

const Visualizador = memo(function Visualizador({
  pdf,
  tamanhos,
  marca,
  aoMudarPagina,
}: {
  pdf: PDFDocumentProxy;
  tamanhos: Tamanho[];
  marca: string;
  aoMudarPagina: (n: number) => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const conteudo = useRef<HTMLDivElement>(null);
  const [medida, setMedida] = useState<{ vw: number; vh: number } | null>(null);
  const [quadro, setQuadro] = useState<Quadro | null>(null);
  const [ampliado, setAmpliado] = useState(false);
  const [dica, setDica] = useState(true);
  const dpr = Math.min(window.devicePixelRatio || 1, 3);

  const vista = useRef<Vista>({ s: 1, x: 0, y: 0 });
  const toques = useRef(new Map<number, { x: number; y: number }>());
  const gesto = useRef<Gesto | null>(null);
  const amostras = useRef<{ t: number; x: number; y: number }[]>([]);
  const toque = useRef<{ t: number; x: number; y: number; moveu: boolean; multi: boolean } | null>(null);
  const ultimoToque = useRef<{ t: number; x: number; y: number } | null>(null);
  const movimento = useRef<number | null>(null);
  const relogio = useRef<number | undefined>(undefined);
  const paginaAtual = useRef(1);
  const anterior = useRef<{ vw: number; vh: number } | null>(null);
  /** A página está inteira na tela (sem ampliação). */
  const encaixado = useRef(true);

  const largura = medida?.vw ?? 0;
  const layout = useMemo(() => {
    let topo = 0;
    const paginas = tamanhos.map((t) => {
      const altura = (largura * t.h) / t.w;
      const p = { topo, altura };
      topo += altura + VAO;
      return p;
    });
    return { paginas, total: Math.max(0, topo - VAO) };
  }, [tamanhos, largura]);
  // Até uns 2,5 px da tela por ponto do PDF: texto de 2 mm de prancha A0 fica legível.
  const sMax = useMemo(
    () => Math.min(30, Math.max(6, (Math.max(...tamanhos.map((t) => t.w)) / Math.max(largura, 1)) * 2.5)),
    [tamanhos, largura],
  );

  // A menor escala mostra a página inteira, de largura e de altura.
  const sMin = useMemo(() => {
    const alta = Math.max(0, ...layout.paginas.map((p) => p.altura));
    return medida && alta > medida.vh ? Math.max(0.2, medida.vh / alta) : 1;
  }, [layout, medida]);

  // Os gestos leem daqui, sem esperar o React.
  const geo = useRef({ vw: 0, vh: 0, sMin, sMax, layout });
  geo.current = { vw: medida?.vw ?? 0, vh: medida?.vh ?? 0, sMin, sMax, layout };

  function limitar(v: Vista): Vista {
    const { vw, vh, sMin, sMax, layout } = geo.current;
    const s = Math.min(sMax, Math.max(sMin, v.s));
    const altura = layout.total * s;
    const x = vw * s <= vw ? (vw - vw * s) / 2 : Math.min(0, Math.max(vw - vw * s, v.x));
    const y = altura <= vh ? (vh - altura) / 2 : Math.min(0, Math.max(vh - altura, v.y));
    return { s, x, y };
  }

  function assentar() {
    window.clearTimeout(relogio.current);
    relogio.current = window.setTimeout(() => {
      if (toques.current.size > 0 || movimento.current !== null) return;
      const { vw, vh } = geo.current;
      setQuadro({ ...vista.current, vw, vh });
    }, 160);
  }

  function aplicar(v: Vista) {
    const nv = limitar(v);
    vista.current = nv;
    if (conteudo.current) conteudo.current.style.transform = `translate3d(${nv.x}px, ${nv.y}px, 0) scale(${nv.s})`;
    const meio = (geo.current.vh / 2 - nv.y) / nv.s;
    let n = 1;
    geo.current.layout.paginas.forEach((p, i) => {
      if (p.topo <= meio) n = i + 1;
    });
    if (n !== paginaAtual.current) {
      paginaAtual.current = n;
      aoMudarPagina(n);
    }
    encaixado.current = nv.s <= geo.current.sMin * 1.02;
    setAmpliado(!encaixado.current);
    assentar();
  }

  function parar() {
    if (movimento.current !== null) cancelAnimationFrame(movimento.current);
    movimento.current = null;
  }

  function animar(alvo: Vista) {
    parar();
    const de = { ...vista.current };
    const para = limitar(alvo);
    const t0 = performance.now();
    const passo = (agora: number) => {
      const k = Math.min(1, (agora - t0) / 240);
      const e = 1 - Math.pow(1 - k, 3);
      movimento.current = k < 1 ? requestAnimationFrame(passo) : null;
      aplicar({ s: de.s + (para.s - de.s) * e, x: de.x + (para.x - de.x) * e, y: de.y + (para.y - de.y) * e });
    };
    movimento.current = requestAnimationFrame(passo);
  }

  /** Amplia (fator > 1) ou reduz mantendo parado o ponto (px, py) da tela. */
  function ampliarEm(fator: number, px: number, py: number, suave = false) {
    const v = vista.current;
    const s = Math.min(geo.current.sMax, Math.max(geo.current.sMin, v.s * fator));
    const alvo = { s, x: px - ((px - v.x) / v.s) * s, y: py - ((py - v.y) / v.s) * s };
    if (suave) animar(alvo);
    else aplicar(alvo);
  }

  /** A vista com a página do meio da tela inteira à vista. `meio` em px da
   *  página ajustada à largura atual. */
  function encaixe(meio: number): Vista {
    const { vh, sMin, layout } = geo.current;
    const p = [...layout.paginas].reverse().find((q) => q.topo <= meio) ?? layout.paginas[0];
    const centro = p ? p.topo + p.altura / 2 : meio;
    return { s: sMin, x: 0, y: vh / 2 - centro * sMin };
  }

  function ajustar() {
    const v = vista.current;
    animar(encaixe((geo.current.vh / 2 - v.y) / v.s));
  }

  function inercia(vx: number, vy: number) {
    parar();
    let antes = performance.now();
    const passo = (agora: number) => {
      const dt = Math.min(32, agora - antes);
      antes = agora;
      const atrito = Math.pow(0.94, dt / 16);
      vx *= atrito;
      vy *= atrito;
      const fim = Math.hypot(vx, vy) < 0.02;
      movimento.current = fim ? null : requestAnimationFrame(passo);
      const v = vista.current;
      aplicar({ s: v.s, x: v.x + vx * dt, y: v.y + vy * dt });
    };
    movimento.current = requestAnimationFrame(passo);
  }

  // Tamanho da tela: no começo, e quando o celular gira (mantém o mesmo ponto no meio).
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setMedida({ vw: el.clientWidth, vh: el.clientHeight });
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useLayoutEffect(() => {
    if (!medida) return;
    const antes = anterior.current;
    anterior.current = medida;
    if (!antes || antes.vw === 0) {
      aplicar({ s: geo.current.sMin, x: 0, y: 0 });
      return;
    }
    const v = vista.current;
    const f = medida.vw / antes.vw;
    const cx = ((antes.vw / 2 - v.x) / v.s) * f;
    const cy = ((antes.vh / 2 - v.y) / v.s) * f;
    // Girou o celular sem estar ampliado: encaixa a página na tela nova.
    if (encaixado.current) {
      aplicar(encaixe(cy));
      return;
    }
    aplicar({ s: v.s, x: medida.vw / 2 - cx * v.s, y: medida.vh / 2 - cy * v.s });
  }, [medida]);

  // Roda do mouse: rola; com Ctrl (ou pinça do touchpad), amplia.
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      parar();
      const r = el.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey) ampliarEm(Math.exp(-e.deltaY * 0.01), e.clientX - r.left, e.clientY - r.top);
      else {
        const f = e.deltaMode === 1 ? 16 : 1;
        const v = vista.current;
        aplicar({ s: v.s, x: v.x - (e.shiftKey ? e.deltaY : e.deltaX) * f, y: v.y - (e.shiftKey ? 0 : e.deltaY) * f });
      }
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => setDica(false), 5000);
    return () => {
      window.clearTimeout(t);
      window.clearTimeout(relogio.current);
      parar();
    };
  }, []);

  function ponto(e: React.PointerEvent) {
    const r = caixa.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function comecar() {
    const ps = [...toques.current.values()];
    amostras.current = [];
    if (ps.length >= 2) {
      const [a, b] = ps;
      gesto.current = { tipo: "pinca", d: Math.hypot(a.x - b.x, a.y - b.y) || 1, m: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    } else if (ps.length === 1) gesto.current = { tipo: "arrasto", ultimo: ps[0] };
    else gesto.current = null;
  }

  function aoTocar(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    parar();
    setDica(false);
    caixa.current?.setPointerCapture(e.pointerId);
    const p = ponto(e);
    toques.current.set(e.pointerId, p);
    if (toques.current.size === 1) toque.current = { t: e.timeStamp, x: p.x, y: p.y, moveu: false, multi: false };
    else if (toque.current) toque.current.multi = true;
    comecar();
  }

  function aoMover(e: React.PointerEvent) {
    if (!toques.current.has(e.pointerId)) return;
    const p = ponto(e);
    toques.current.set(e.pointerId, p);
    const g = gesto.current;
    if (!g) return;
    const v = vista.current;
    if (g.tipo === "pinca") {
      const [a, b] = [...toques.current.values()];
      if (!a || !b) return;
      const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const s = Math.min(geo.current.sMax, Math.max(geo.current.sMin, (v.s * d) / g.d));
      // O ponto que estava entre os dedos continua entre os dedos.
      aplicar({ s, x: m.x - ((g.m.x - v.x) / v.s) * s, y: m.y - ((g.m.y - v.y) / v.s) * s });
      gesto.current = { tipo: "pinca", d, m };
    } else {
      const t = toque.current;
      if (t && Math.hypot(p.x - t.x, p.y - t.y) > 8) t.moveu = true;
      aplicar({ s: v.s, x: v.x + p.x - g.ultimo.x, y: v.y + p.y - g.ultimo.y });
      g.ultimo = p;
      const am = amostras.current;
      am.push({ t: e.timeStamp, x: p.x, y: p.y });
      while (am.length > 2 && e.timeStamp - am[0].t > 100) am.shift();
    }
  }

  function aoSoltar(e: React.PointerEvent) {
    if (!toques.current.has(e.pointerId)) return;
    toques.current.delete(e.pointerId);
    if (toques.current.size > 0) {
      comecar(); // tirou um dedo da pinça: segue arrastando com o outro
      return;
    }
    gesto.current = null;
    const t = toque.current;
    toque.current = null;
    if (e.type === "pointerup" && t && !t.moveu && !t.multi && e.timeStamp - t.t < 300) {
      const u = ultimoToque.current;
      if (u && t.t - u.t < 350 && Math.hypot(u.x - t.x, u.y - t.y) < 40) {
        ultimoToque.current = null;
        // Toque duplo: aproxima no ponto tocado; se já estiver perto, volta à tela inteira.
        if (vista.current.s < geo.current.sMin * 1.8) ampliarEm((3 * geo.current.sMin) / vista.current.s, t.x, t.y, true);
        else ajustar();
        return;
      }
      ultimoToque.current = { t: t.t, x: t.x, y: t.y };
    }
    const am = amostras.current;
    if (am.length >= 2 && e.timeStamp - am[am.length - 1].t < 80) {
      const a = am[0];
      const b = am[am.length - 1];
      const dt = b.t - a.t;
      if (dt > 0) {
        const vx = (b.x - a.x) / dt;
        const vy = (b.y - a.y) / dt;
        if (Math.hypot(vx, vy) > 0.25) {
          inercia(vx, vy);
          return;
        }
      }
    }
    assentar();
  }

  const meioDaTela = () => ({ x: geo.current.vw / 2, y: geo.current.vh / 2 });
  // Prancha deitada com o celular em pé: vale sugerir girar.
  const girar = !!medida && medida.vh > medida.vw && tamanhos[0].w > tamanhos[0].h * 1.15;

  return (
    <>
      <div
        className="leitor-tela-caixa"
        ref={caixa}
        onPointerDown={aoTocar}
        onPointerMove={aoMover}
        onPointerUp={aoSoltar}
        onPointerCancel={aoSoltar}
        onDragStart={(e) => e.preventDefault()}
      >
        <div className="leitor-tela-conteudo" ref={conteudo} style={{ width: largura, height: layout.total }}>
          {largura > 0 &&
            tamanhos.map((t, i) => (
              <Pagina
                key={i}
                pdf={pdf}
                numero={i + 1}
                largura={largura}
                altura={layout.paginas[i].altura}
                topo={layout.paginas[i].topo}
                larguraPdf={t.w}
                marca={marca}
                quadro={quadro}
                dpr={dpr}
                liberar={tamanhos.length > 6}
                raiz={caixa}
              />
            ))}
        </div>
      </div>

      <div className="leitor-tela-acoes">
        <button className="so-mouse" onClick={() => ampliarEm(1.6, meioDaTela().x, meioDaTela().y, true)} aria-label="Ampliar">
          +
        </button>
        <button className="so-mouse" onClick={() => ampliarEm(1 / 1.6, meioDaTela().x, meioDaTela().y, true)} aria-label="Reduzir">
          −
        </button>
        {ampliado && (
          <button className="leitor-tela-ajustar" onClick={ajustar}>
            Ajustar à tela
          </button>
        )}
      </div>

      {dica && (
        <p className="leitor-tela-dica">
          Afaste dois dedos para ampliar · toque duas vezes para aproximar
          {girar && (
            <>
              <br />
              Deite o celular para a prancha ficar maior
            </>
          )}
        </p>
      )}
    </>
  );
});

/* ----------------------------------------------------------------- página */

function Pagina({
  pdf,
  numero,
  largura,
  altura,
  topo,
  larguraPdf,
  marca,
  quadro,
  dpr,
  liberar,
  raiz,
}: {
  pdf: PDFDocumentProxy;
  numero: number;
  /** Tamanho da página com o projeto ajustado à largura da tela, em px. */
  largura: number;
  altura: number;
  topo: number;
  /** Largura da página no PDF, em pontos. */
  larguraPdf: number;
  marca: string;
  quadro: Quadro | null;
  dpr: number;
  liberar: boolean;
  raiz: RefObject<HTMLDivElement>;
}) {
  const folha = useRef<HTMLDivElement>(null);
  const base = useRef<HTMLCanvasElement>(null);
  const detalhe = useRef<HTMLCanvasElement>(null);
  const [perto, setPerto] = useState(false);
  const kBase = useRef(0);
  /** Trecho que o canvas de detalhe tem hoje (px da página) e sua escala. */
  const feito = useRef<{ x1: number; y1: number; x2: number; y2: number; k: number } | null>(null);

  // Só desenha a página quando ela está na tela ou perto (economiza memória no celular).
  useEffect(() => {
    const el = folha.current;
    if (!el) return;
    const io = new IntersectionObserver((itens) => setPerto(itens.some((i) => i.isIntersecting)), {
      root: raiz.current,
      rootMargin: "100% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [raiz]);

  useEffect(() => {
    const c = base.current;
    const d = detalhe.current;
    return () => {
      soltar(c);
      soltar(d);
    };
  }, []);

  // A página inteira, na resolução da tela. É ela que aparece durante o gesto.
  useEffect(() => {
    const c = base.current;
    if (!c) return;
    if (!perto) {
      if (liberar) {
        soltar(c);
        kBase.current = 0;
      }
      return;
    }
    if (kBase.current > 0 && c.width === Math.ceil(largura * kBase.current)) return;
    let cancelado = false;
    let tarefa: { cancel: () => void } | null = null;
    (async () => {
      const pagina = await pdf.getPage(numero);
      if (cancelado) return;
      const k = Math.min(dpr, Math.sqrt(PIXELS_BASE / (largura * altura)));
      c.width = Math.ceil(largura * k);
      c.height = Math.ceil(altura * k);
      const ctx = c.getContext("2d");
      if (!ctx) return;
      const render = pagina.render({ canvasContext: ctx, viewport: pagina.getViewport({ scale: (largura * k) / larguraPdf }) });
      tarefa = render;
      try {
        await render.promise;
      } catch {
        return;
      }
      if (cancelado) return;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      marcar(ctx, largura, altura, marca);
      kBase.current = k;
    })();
    return () => {
      cancelado = true;
      tarefa?.cancel();
    };
  }, [pdf, numero, largura, altura, larguraPdf, marca, perto, dpr, liberar]);

  // O trecho ampliado, redesenhado na resolução da ampliação quando o dedo para.
  useEffect(() => {
    const d = detalhe.current;
    if (!d || !quadro) return;
    const esconder = () => {
      d.style.display = "none";
      soltar(d);
      feito.current = null;
    };
    const kD = quadro.s * dpr;
    if (kD <= (kBase.current || dpr) * 1.15) return esconder();
    // O que aparece na tela, em px da página.
    const vx = -quadro.x / quadro.s;
    const vy = -quadro.y / quadro.s - topo;
    const vw = quadro.vw / quadro.s;
    const vh = quadro.vh / quadro.s;
    const corta = (ax: number, ay: number, aw: number, ah: number) => ({
      x1: Math.max(0, ax),
      y1: Math.max(0, ay),
      x2: Math.min(largura, ax + aw),
      y2: Math.min(altura, ay + ah),
    });
    const visivel = corta(vx, vy, vw, vh);
    if (visivel.x2 <= visivel.x1 || visivel.y2 <= visivel.y1) return esconder();
    // Já desenhado com essa ampliação e cobrindo o que se vê: nada a fazer.
    const f = feito.current;
    if (
      f &&
      Math.abs(f.k - kD) / kD < 0.02 &&
      f.x1 <= visivel.x1 + 0.5 &&
      f.y1 <= visivel.y1 + 0.5 &&
      f.x2 >= visivel.x2 - 0.5 &&
      f.y2 >= visivel.y2 - 0.5
    )
      return;
    // Uma folga em volta, para arrastar um pouco sem ver borrado.
    let area = corta(vx - vw * 0.25, vy - vh * 0.25, vw * 1.5, vh * 1.5);
    if ((area.x2 - area.x1) * (area.y2 - area.y1) * kD * kD > PIXELS_DETALHE) area = visivel;
    const { x1, y1, x2, y2 } = area;
    const k = Math.min(kD, Math.sqrt(PIXELS_DETALHE / ((x2 - x1) * (y2 - y1))));

    let cancelado = false;
    let tarefa: { cancel: () => void } | null = null;
    const rascunho = document.createElement("canvas");
    (async () => {
      const pagina = await pdf.getPage(numero);
      if (cancelado) return;
      rascunho.width = Math.ceil((x2 - x1) * k);
      rascunho.height = Math.ceil((y2 - y1) * k);
      const ctx = rascunho.getContext("2d");
      if (!ctx) return;
      const render = pagina.render({
        canvasContext: ctx,
        viewport: pagina.getViewport({ scale: (largura * k) / larguraPdf, offsetX: -x1 * k, offsetY: -y1 * k }),
      });
      tarefa = render;
      try {
        await render.promise;
      } catch {
        return;
      }
      if (cancelado) return;
      ctx.setTransform(k, 0, 0, k, -x1 * k, -y1 * k);
      marcar(ctx, largura, altura, marca);
      d.width = rascunho.width;
      d.height = rascunho.height;
      d.getContext("2d")?.drawImage(rascunho, 0, 0);
      d.style.left = `${x1}px`;
      d.style.top = `${y1}px`;
      d.style.width = `${rascunho.width / k}px`;
      d.style.height = `${rascunho.height / k}px`;
      d.style.display = "block";
      feito.current = { x1, y1, x2: x1 + rascunho.width / k, y2: y1 + rascunho.height / k, k: kD };
    })().finally(() => soltar(rascunho));
    return () => {
      cancelado = true;
      tarefa?.cancel();
    };
  }, [quadro, pdf, numero, largura, altura, topo, larguraPdf, marca, dpr]);

  return (
    <div className="leitor-tela-folha" ref={folha} style={{ top: topo, width: largura, height: altura }}>
      <canvas ref={base} className="leitor-tela-base" aria-label={`Página ${numero}`} />
      <canvas ref={detalhe} className="leitor-tela-detalhe" />
    </div>
  );
}
