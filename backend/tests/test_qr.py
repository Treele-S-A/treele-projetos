"""QR Code do projeto na parede da obra (TREELE, 16/12/2026): a folha, o link
que sempre abre a revisão vigente, a localização obrigatória, o aviso de
acesso longe da obra, o cancelamento e quem pode o quê."""

from urllib.parse import urlsplit

from sqlalchemy import select

from app.config import settings
from app.db import SessionLocal
from app.models import Notificacao

from .conftest import autenticar, enviar_arquivo

SENHA = "senha-qr-12345"
PDF = b"%PDF-1.7\n" + b"0" * 300
CASA = "Rua de Teste, 100 – Centro – Curitiba – PR"
OBRA = (-25.5012, -49.2908)
PERTO = {"latitude": -25.5030, "longitude": -49.2900, "precisao": 20}
LONGE = {"latitude": -25.4284, "longitude": -49.2733, "precisao": 30}  # ~8 km


def _pessoa(cliente, admin, obra, apelido, papel):
    email = f"{apelido}@qr.teste.com.br"
    u = cliente.post("/usuarios", json={"nome": apelido.title(), "email": email, "senha": SENHA}, headers=admin).json()
    cliente.post(f"/obras/{obra}/membros", json={"usuario_id": u["id"], "papel": papel}, headers=admin)
    return autenticar(cliente, email, SENHA), u["id"]


def _token(url):
    return urlsplit(url).path.rsplit("/", 1)[-1]


def test_qr_da_obra(cliente, admin, monkeypatch):
    monkeypatch.setattr(settings, "ata_analise_obrigatoria", False)
    obra = cliente.post("/obras", json={"codigo": "QRA", "nome": "Obra QR", "endereco": CASA}, headers=admin).json()["id"]
    coord, coord_id = _pessoa(cliente, admin, obra, "coordqr", "coordenador")
    campo, _ = _pessoa(cliente, admin, obra, "campoqr", "obra")
    proj, _ = _pessoa(cliente, admin, obra, "projqr", "projetista")
    r = enviar_arquivo(cliente, proj, obra, "QRA-HID-PE-AGUA-R00.pdf", PDF).json()
    assert cliente.post(f"/revisoes/{r['revisao']['id']}/publicar", json={"avisar": False}, headers=coord).status_code == 200
    doc = cliente.get(f"/obras/{obra}/documentos?busca=QRA-HID", headers=coord).json()["itens"][0]["id"]

    # A obra imprime a folha; o projetista não tem o QR.
    assert cliente.get(f"/documentos/{doc}/qr", headers=campo).json() is None
    folha = cliente.get(f"/documentos/{doc}/qr/pdf", headers=campo)
    assert folha.status_code == 200 and folha.content.startswith(b"%PDF")
    qr = cliente.get(f"/documentos/{doc}/qr", headers=campo).json()
    assert qr["pode_cancelar"] is False and "/q/" in qr["url"]
    assert cliente.get(f"/documentos/{doc}/qr/pdf", headers=campo).status_code == 200
    assert cliente.get(f"/documentos/{doc}/qr", headers=campo).json()["url"] == qr["url"]  # a mesma folha
    assert cliente.get(f"/documentos/{doc}/qr/pdf", headers=proj).status_code == 403
    token = _token(qr["url"])

    # Sem login: o cabeçalho, e o projeto só com a localização.
    info = cliente.get(f"/publico/qr/{token}")
    assert info.status_code == 200 and info.json()["documento"] == "QRA-HID-PE-AGUA"
    assert cliente.post(f"/publico/qr/{token}/abrir", json={}).status_code == 422
    aberto = cliente.post(f"/publico/qr/{token}/abrir", json=PERTO).json()
    assert aberto["revisao"] == "00" and "acesso nº" in aberto["marca"]
    partes = urlsplit(aberto["pdf"])
    assert cliente.get(f"{partes.path}?{partes.query}").content == PDF

    # Obra sem localização: registra, sem aviso. Com localização: perto não
    # avisa; longe avisa os coordenadores, uma vez por dia.
    assert cliente.patch(f"/obras/{obra}", json={"localizacao": "-25,5012; -49,2908"}, headers=admin).json()["latitude"] == OBRA[0]
    assert cliente.patch(f"/obras/{obra}", json={"localizacao": "abc"}, headers=admin).status_code == 422
    cliente.post(f"/publico/qr/{token}/abrir", json=PERTO)
    cliente.post(f"/publico/qr/{token}/abrir", json=LONGE)
    cliente.post(f"/publico/qr/{token}/abrir", json=LONGE)
    cliente.post(f"/publico/qr/{token}/abrir", json={**LONGE, "precisao": 9000})
    with SessionLocal() as db:
        avisos = list(db.scalars(select(Notificacao).where(Notificacao.documento_id == doc,
                                                           Notificacao.tipo == "acesso_qr_distante")))
    # Um aviso por coordenador (o administrador que criou a obra também é),
    # mesmo com dois acessos longe no dia; só no sistema.
    ids = [a.usuario_id for a in avisos]
    assert coord_id in ids and len(ids) == len(set(ids)) and all(a.email_enviado_em is None for a in avisos)

    lista = cliente.get(f"/documentos/{doc}/qr/acessos", headers=coord).json()
    assert lista["total"] == 5 and lista["obra_tem_localizacao"]
    assert [i["situacao"] for i in lista["itens"]] == ["imprecisa", "fora", "fora", "dentro", "sem_obra"]
    assert 7000 < lista["itens"][1]["distancia"] < 9000
    assert cliente.get(f"/documentos/{doc}/qr/acessos", headers=campo).status_code == 403

    # Revisão nova liberada: o mesmo QR abre a R01.
    r1 = enviar_arquivo(cliente, proj, obra, "QRA-HID-PE-AGUA-R01.pdf", PDF + b"1", autorizar_com=coord).json()
    cliente.post(f"/revisoes/{r1['revisao']['id']}/publicar", json={"avisar": False}, headers=coord)
    assert cliente.post(f"/publico/qr/{token}/abrir", json=PERTO).json()["revisao"] == "01"

    # Cancelar: só coordenador; a folha antiga para de abrir.
    assert cliente.post(f"/documentos/{doc}/qr/cancelar", headers=campo).status_code == 403
    novo = cliente.post(f"/documentos/{doc}/qr/cancelar", headers=coord).json()
    assert novo["url"] != qr["url"]
    assert cliente.get(f"/publico/qr/{token}").status_code == 410
    assert cliente.post(f"/publico/qr/{token}/abrir", json=PERTO).status_code == 410
    assert cliente.get(f"/publico/qr/{_token(novo['url'])}").status_code == 200
    assert cliente.get("/publico/qr/naoexiste").status_code == 404
