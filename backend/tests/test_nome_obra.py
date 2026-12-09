"""Nome da obra editável nas configurações (TREELE, 09/12/2026); o código fica."""

from .conftest import autenticar

CASA = "Rua de Teste, 100 – Centro – Curitiba – PR"


def test_admin_renomeia_e_coordenador_nao(cliente, admin):
    obra = cliente.post("/obras", json={"codigo": "NOM", "nome": "Nome antigo", "endereco": CASA}, headers=admin).json()
    r = cliente.patch(f"/obras/{obra['id']}", json={"nome": "  Residencial Nome Novo  "}, headers=admin)
    assert r.status_code == 200 and r.json()["nome"] == "Residencial Nome Novo" and r.json()["codigo"] == "NOM"
    assert cliente.patch(f"/obras/{obra['id']}", json={"nome": "   "}, headers=admin).status_code == 422
    assert cliente.patch(f"/obras/{obra['id']}", json={"nome": "x" * 201}, headers=admin).status_code == 422

    u = cliente.post("/usuarios", json={"nome": "Coord Nome", "email": "coordnome@nome.teste.com.br",
                                        "senha": "senha-nome-12345"}, headers=admin).json()
    cliente.post(f"/obras/{obra['id']}/membros", json={"usuario_id": u["id"], "papel": "coordenador"}, headers=admin)
    coord = autenticar(cliente, "coordnome@nome.teste.com.br", "senha-nome-12345")
    assert cliente.patch(f"/obras/{obra['id']}", json={"nome": "Outro"}, headers=coord).status_code == 403
