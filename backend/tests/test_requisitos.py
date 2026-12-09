"""Requisitos do PRO-FL-005 por disciplina em PDF (TREELE, 09/12/2026), para
anexar ao contrato do projetista externo."""


def test_lista_e_pdf_das_disciplinas(cliente, admin):
    lista = cliente.get("/atas/requisitos", headers=admin).json()
    por = {d["codigo"]: d for d in lista}
    assert {"ARQ", "EST", "HID", "ELE", "FUN"} <= set(por)
    assert por["FUN"]["blocos"] == ["Sondagem", "Fundação"]

    r = cliente.get("/atas/requisitos/pdf?disciplinas=HID,ele,FUN", headers=admin)
    assert r.status_code == 200 and r.content.startswith(b"%PDF")
    assert "Requisitos de projeto - HID-ELE-FUN.pdf" in r.headers["content-disposition"].replace("%20", " ")

    assert cliente.get("/atas/requisitos/pdf?disciplinas=GAS", headers=admin).status_code == 422
    assert cliente.get("/atas/requisitos/pdf?disciplinas=", headers=admin).status_code == 422
    assert cliente.get("/atas/requisitos").status_code == 401
