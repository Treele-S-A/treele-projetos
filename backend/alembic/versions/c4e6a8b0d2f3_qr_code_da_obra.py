"""QR Code do projeto para a obra, acessos com localização e coordenadas da obra

Revision ID: c4e6a8b0d2f3
Revises: b3d5f7a9c1e2
Create Date: 2026-12-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c4e6a8b0d2f3"
down_revision: Union[str, Sequence[str], None] = "b3d5f7a9c1e2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("obras") as t:
        t.add_column(sa.Column("latitude", sa.Float(), nullable=True))
        t.add_column(sa.Column("longitude", sa.Float(), nullable=True))
    op.create_table(
        "qr_documentos",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("documento_id", sa.Integer(), sa.ForeignKey("documentos.id", ondelete="CASCADE"), nullable=False),
        sa.Column("token", sa.String(64), nullable=False),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False),
        sa.Column("criado_por_id", sa.Integer(), sa.ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True),
        sa.Column("cancelado_em", sa.DateTime(timezone=True), nullable=True),
        sa.Column("cancelado_por_id", sa.Integer(), sa.ForeignKey("usuarios.id", ondelete="SET NULL"), nullable=True),
    )
    op.create_index("ix_qr_documentos_documento_id", "qr_documentos", ["documento_id"])
    op.create_index("ix_qr_documentos_token", "qr_documentos", ["token"], unique=True)
    op.create_table(
        "acessos_qr",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("qr_id", sa.Integer(), sa.ForeignKey("qr_documentos.id", ondelete="CASCADE"), nullable=False),
        sa.Column("obra_id", sa.Integer(), sa.ForeignKey("obras.id", ondelete="CASCADE"), nullable=False),
        sa.Column("documento_id", sa.Integer(), sa.ForeignKey("documentos.id", ondelete="CASCADE"), nullable=False),
        sa.Column("revisao_id", sa.Integer(), sa.ForeignKey("revisoes.id", ondelete="SET NULL"), nullable=True),
        sa.Column("criado_em", sa.DateTime(timezone=True), nullable=False),
        sa.Column("latitude", sa.Float(), nullable=False),
        sa.Column("longitude", sa.Float(), nullable=False),
        sa.Column("precisao", sa.Float(), nullable=True),
        sa.Column("distancia", sa.Float(), nullable=True),
        sa.Column("situacao", sa.String(12), nullable=False),
        sa.Column("dispositivo", sa.String(80), nullable=True),
    )
    for coluna in ("qr_id", "obra_id", "documento_id", "criado_em"):
        op.create_index(f"ix_acessos_qr_{coluna}", "acessos_qr", [coluna])


def downgrade() -> None:
    for coluna in ("qr_id", "obra_id", "documento_id", "criado_em"):
        op.drop_index(f"ix_acessos_qr_{coluna}", "acessos_qr")
    op.drop_table("acessos_qr")
    op.drop_index("ix_qr_documentos_token", "qr_documentos")
    op.drop_index("ix_qr_documentos_documento_id", "qr_documentos")
    op.drop_table("qr_documentos")
    with op.batch_alter_table("obras") as t:
        t.drop_column("longitude")
        t.drop_column("latitude")
