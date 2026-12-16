"""QR Code do projeto na parede da obra (TREELE, 16/12/2026).

A equipe de obra e os coordenadores imprimem, pela página do documento, uma
folha A4 com o QR Code do projeto. O código guarda um link fixo
(`/q/<token>`) que abre, sem login, a revisão liberada para obra vigente:
saiu revisão nova, a mesma folha já leva a ela.

Restrições, combinadas com a TREELE:
- o projeto abre num leitor próprio (pdf.js), sem botão de baixar, com marca
  d'água em cada página (obra, data, hora e número do acesso);
- só abre com a localização do celular, que fica no registro de acessos com
  a distância até a obra (guardado por 12 meses);
- acesso a mais de 2 km da obra avisa os coordenadores no sistema, sem
  e-mail, uma vez por QR por dia;
- o coordenador cancela o QR (a folha antiga para de abrir) e gera outro.

A rota pública só entrega um endereço assinado de poucos minutos para o PDF da
revisão vigente; o arquivo nunca tem link permanente.
"""

import math
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from pydantic import BaseModel, Field
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..deps import ContextoObra, montar_contexto, status_visiveis, usuario_atual
from ..enums import PapelObra, StatusArquivo, StatusRevisao, TipoArquivo, TipoNotificacao
from ..models import AcessoQr, Documento, Notificacao, QrDocumento, Revisao, Usuario
from ..services import auditoria, notificacoes, qr_pdf, tempo
from ..services.storage import armazenamento

router = APIRouter(tags=["QR Code da obra"])

RAIO_METROS = 2000
GUARDA = timedelta(days=365)
URL_PDF_SEGUNDOS = 300


class QrOut(BaseModel):
    url: str
    criado_em: datetime
    criado_por: str | None
    pode_cancelar: bool


class AcessoOut(BaseModel):
    id: int
    criado_em: datetime
    revisao: str | None
    latitude: float
    longitude: float
    precisao: float | None
    distancia: float | None
    situacao: str
    dispositivo: str | None


class AcessosOut(BaseModel):
    itens: list[AcessoOut]
    total: int
    obra_tem_localizacao: bool


class Localizacao(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    precisao: float | None = Field(default=None, ge=0)


def _agora() -> datetime:
    return datetime.now(timezone.utc)


def _url(qr: QrDocumento) -> str:
    return f"{settings.endereco_site}/q/{qr.token}"


def _documento(db: Session, usuario: Usuario, documento_id: int) -> tuple[Documento, ContextoObra]:
    """O documento, para quem imprime a folha: a equipe de obra e os
    coordenadores (e o administrador). Projetista e comercial não."""
    documento = db.get(Documento, documento_id)
    if documento is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Documento não encontrado.")
    ctx = montar_contexto(db, usuario, documento.obra_id)
    visiveis = status_visiveis(ctx)
    if not ctx.ve_disciplina(documento.disciplina.codigo) or not any(r.status in visiveis for r in documento.revisoes):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Documento não encontrado.")
    if not (usuario.admin or ctx.papel in (PapelObra.obra, PapelObra.coordenador)):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "O QR Code da obra é da equipe de obra e dos coordenadores.")
    return documento, ctx


def _pode_cancelar(ctx: ContextoObra) -> bool:
    return ctx.usuario.admin or ctx.papel == PapelObra.coordenador


def _ativo(db: Session, documento_id: int) -> QrDocumento | None:
    return db.scalar(
        select(QrDocumento).where(QrDocumento.documento_id == documento_id, QrDocumento.cancelado_em.is_(None))
    )


def _criar(db: Session, documento: Documento, usuario: Usuario) -> QrDocumento:
    qr = QrDocumento(documento_id=documento.id, token=secrets.token_urlsafe(24), criado_por_id=usuario.id)
    db.add(qr)
    db.flush()
    return qr


def _saida(db: Session, qr: QrDocumento, ctx: ContextoObra) -> QrOut:
    autor = db.get(Usuario, qr.criado_por_id) if qr.criado_por_id else None
    return QrOut(url=_url(qr), criado_em=qr.criado_em, criado_por=autor.nome if autor else None,
                 pode_cancelar=_pode_cancelar(ctx))


@router.get("/documentos/{documento_id}/qr", response_model=QrOut | None)
def ver(documento_id: int, usuario: Usuario = Depends(usuario_atual), db: Session = Depends(get_db)):
    documento, ctx = _documento(db, usuario, documento_id)
    qr = _ativo(db, documento.id)
    return _saida(db, qr, ctx) if qr else None


@router.get("/documentos/{documento_id}/qr/pdf")
def folha(
    documento_id: int, request: Request, usuario: Usuario = Depends(usuario_atual), db: Session = Depends(get_db)
):
    """A folha A4 para imprimir. Gera o QR na primeira vez; depois, sempre o
    mesmo, para as cópias já coladas continuarem valendo."""
    documento, ctx = _documento(db, usuario, documento_id)
    qr = _ativo(db, documento.id)
    if qr is None:
        qr = _criar(db, documento, usuario)
        auditoria.registrar(db, acao="qr_criado", entidade="documento", entidade_id=documento.id, usuario=usuario,
                            obra_id=documento.obra_id, detalhes={"documento": documento.codigo}, request=request)
        db.commit()
    conteudo = qr_pdf.gerar(
        _url(qr), f"{ctx.obra.codigo} · {ctx.obra.nome}", documento.codigo, documento.titulo,
        f"{documento.disciplina.codigo} · {documento.disciplina.nome}", tempo.data_hora_br(_agora()),
    )
    return Response(conteudo, media_type="application/pdf",
                    headers={"Content-Disposition": f'attachment; filename="QR Code - {documento.codigo}.pdf"'})


@router.post("/documentos/{documento_id}/qr/cancelar", response_model=QrOut)
def cancelar(
    documento_id: int, request: Request, usuario: Usuario = Depends(usuario_atual), db: Session = Depends(get_db)
):
    """Cancela o QR que vale (a folha colada para de abrir) e gera outro."""
    documento, ctx = _documento(db, usuario, documento_id)
    if not _pode_cancelar(ctx):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Só o coordenador cancela o QR Code.")
    antigo = _ativo(db, documento.id)
    if antigo is not None:
        antigo.cancelado_em = _agora()
        antigo.cancelado_por_id = usuario.id
        db.flush()
    novo = _criar(db, documento, usuario)
    auditoria.registrar(db, acao="qr_cancelado", entidade="documento", entidade_id=documento.id, usuario=usuario,
                        obra_id=documento.obra_id, detalhes={"documento": documento.codigo}, request=request)
    db.commit()
    return _saida(db, novo, ctx)


@router.get("/documentos/{documento_id}/qr/acessos", response_model=AcessosOut)
def acessos(
    documento_id: int,
    pagina: int = Query(1, ge=1),
    por_pagina: int = Query(30, ge=1, le=200),
    usuario: Usuario = Depends(usuario_atual),
    db: Session = Depends(get_db),
):
    """O registro de acessos pelo QR (de todos os QR do documento), para os
    coordenadores."""
    documento, ctx = _documento(db, usuario, documento_id)
    if not _pode_cancelar(ctx):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "O registro de acessos é dos coordenadores.")
    base = select(AcessoQr).where(AcessoQr.documento_id == documento.id)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    linhas = db.scalars(base.order_by(AcessoQr.criado_em.desc(), AcessoQr.id.desc())
                        .offset((pagina - 1) * por_pagina).limit(por_pagina)).all()
    return AcessosOut(
        itens=[AcessoOut(id=a.id, criado_em=a.criado_em, revisao=a.revisao.numero if a.revisao else None,
                         latitude=a.latitude, longitude=a.longitude, precisao=a.precisao, distancia=a.distancia,
                         situacao=a.situacao, dispositivo=a.dispositivo) for a in linhas],
        total=total,
        obra_tem_localizacao=ctx.obra.latitude is not None and ctx.obra.longitude is not None,
    )


# ---------------------------------------------------------------- sem login


def _qr_publico(db: Session, token: str) -> QrDocumento:
    qr = db.scalar(select(QrDocumento).where(QrDocumento.token == token))
    if qr is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "QR Code não encontrado.")
    if qr.cancelado_em is not None:
        raise HTTPException(
            status.HTTP_410_GONE,
            "Este QR Code foi cancelado. Peça à equipe da obra a folha nova deste projeto.",
        )
    return qr


def _vigente(documento: Documento) -> tuple[Revisao, object] | None:
    """A revisão liberada para obra e o PDF dela."""
    liberada = next((r for r in documento.revisoes if r.status == StatusRevisao.liberado_para_obra), None)
    if liberada is None:
        return None
    pdf = next((a for a in liberada.arquivos if a.tipo == TipoArquivo.pdf and a.status == StatusArquivo.disponivel), None)
    return (liberada, pdf) if pdf else None


def _cabecalho(qr: QrDocumento) -> dict:
    d = qr.documento
    return {
        "obra": f"{d.obra.codigo} · {d.obra.nome}",
        "documento": d.codigo,
        "titulo": d.titulo,
        "disciplina": f"{d.disciplina.codigo} · {d.disciplina.nome}",
    }


@router.get("/publico/qr/{token}")
def publico(token: str, db: Session = Depends(get_db)):
    """O que a tela mostra antes de pedir a localização."""
    return _cabecalho(_qr_publico(db, token))


def distancia_metros(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Distância em linha reta sobre a Terra (haversine)."""
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def _situacao(obra, local: Localizacao) -> tuple[float | None, str]:
    if obra.latitude is None or obra.longitude is None:
        return None, "sem_obra"
    d = distancia_metros(obra.latitude, obra.longitude, local.latitude, local.longitude)
    if d <= RAIO_METROS:
        return d, "dentro"
    # Fora pela leitura, mas o erro do GPS cobre a diferença: não dá para afirmar.
    if local.precisao is not None and d - local.precisao <= RAIO_METROS:
        return d, "imprecisa"
    return d, "fora"


def _avisar_longe(db: Session, qr: QrDocumento, acesso: AcessoQr) -> None:
    """Coordenadores da obra, só no sistema, uma vez por QR por dia."""
    documento = qr.documento
    inicio_do_dia = tempo.local(_agora()).replace(hour=0, minute=0, second=0, microsecond=0)
    ja = db.scalar(select(func.count(AcessoQr.id)).where(
        AcessoQr.qr_id == qr.id, AcessoQr.situacao == "fora",
        AcessoQr.id != acesso.id, AcessoQr.criado_em >= inicio_do_dia,
    ))
    if ja:
        return
    km = (acesso.distancia or 0) / 1000
    for u in notificacoes.coordenadores(db, documento.obra_id):
        db.add(Notificacao(
            usuario_id=u.id, tipo=TipoNotificacao.acesso_qr_distante, obra_id=documento.obra_id,
            documento_id=documento.id, revisao_id=acesso.revisao_id,
            titulo=f"QR Code aberto longe da obra · {documento.codigo}",
            texto=(
                f"O projeto {documento.codigo} foi aberto pelo QR Code a {km:.1f} km da obra "
                f"{documento.obra.codigo} · {documento.obra.nome}, em {tempo.data_hora_br(acesso.criado_em)} "
                f"({acesso.dispositivo or 'aparelho não identificado'}).\n\n"
                "Veja o local no registro de acessos, na página do documento. Se a folha saiu da obra, "
                "cancele o QR Code e imprima outro."
            ),
        ))


@router.post("/publico/qr/{token}/abrir")
def abrir(token: str, local: Localizacao, request: Request, db: Session = Depends(get_db)):
    """Abre o projeto: grava o acesso com a localização e devolve um endereço
    do PDF que vale poucos minutos, com o texto da marca d'água."""
    qr = _qr_publico(db, token)
    documento = qr.documento
    vigente = _vigente(documento)
    distancia, situacao = _situacao(documento.obra, local)
    acesso = AcessoQr(
        qr_id=qr.id, obra_id=documento.obra_id, documento_id=documento.id,
        revisao_id=vigente[0].id if vigente else None,
        latitude=local.latitude, longitude=local.longitude, precisao=local.precisao,
        distancia=distancia, situacao=situacao, dispositivo=(auditoria.dispositivo(request) or "")[:80] or None,
        criado_em=_agora(),
    )
    db.add(acesso)
    db.flush()
    if situacao == "fora":
        _avisar_longe(db, qr, acesso)
    # Registro guardado por 12 meses.
    db.execute(delete(AcessoQr).where(AcessoQr.criado_em < _agora() - GUARDA))
    db.commit()

    if vigente is None:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "Este projeto ainda não tem revisão liberada para obra. Fale com a equipe de projetos.",
        )
    revisao, pdf = vigente
    return {
        **_cabecalho(qr),
        "revisao": revisao.numero,
        "liberada_em": revisao.publicada_em,
        "acesso": acesso.id,
        "marca": (
            f"Uso exclusivo da obra {documento.obra.codigo} · Treèle · "
            f"{tempo.data_hora_br(acesso.criado_em)} · acesso nº {acesso.id}"
        ),
        "pdf": armazenamento.url_visualizar(pdf.storage_key, pdf.nome_original, expira=URL_PDF_SEGUNDOS),
    }
