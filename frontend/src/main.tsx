import { StrictMode, Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { ProvedorSessao } from "./sessao";
import "./estilos.css";
// Por cima do estilos.css: a linguagem dos painéis da treèle (01/10/2026).
import "./tema-painel.css";
import "./rh-visual.css";
import "./tema-escuro.css";
import { lerTema } from "./tema";

document.documentElement.dataset.tema = lerTema();

// Projeto aberto pelo QR Code da obra (16/12/2026): sem login, sem a moldura
// do sistema, e com o pdf.js num pedaço à parte.
const LeitorQr = lazy(() => import("./paginas/LeitorQr"));
const qr = window.location.pathname.match(/^\/q\/([A-Za-z0-9_-]+)\/?$/);

createRoot(document.getElementById("raiz")!).render(
  <StrictMode>
    {qr ? (
      <Suspense fallback={null}>
        <LeitorQr token={qr[1]} />
      </Suspense>
    ) : (
      <BrowserRouter>
        <ProvedorSessao>
          <App />
        </ProvedorSessao>
      </BrowserRouter>
    )}
  </StrictMode>,
);
