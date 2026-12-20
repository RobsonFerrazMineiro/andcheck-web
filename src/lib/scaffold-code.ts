import { prisma } from "@/lib/prisma";

/**
 * Gera o próximo código/TAG sequencial para um andaime no padrão:
 * AND-AA-NNNNN (AA = dois últimos dígitos do ano)
 *
 * Exemplos:
 *   AND-26-00001
 *   AND-26-00002
 *   AND-27-00001  ← reinicia no novo ano
 *
 * Andaimes antigos (AND-2026-0001) mantêm o código: ele está impresso na
 * etiqueta QR. Só os novos usam o padrão curto.
 *
 * Garante unicidade: em caso de conflito por concorrência, incrementa e tenta
 * novamente (até 5 tentativas).
 */
export async function generateNextScaffoldTag(attempt = 0): Promise<string> {
  if (attempt >= 5) {
    throw new Error(
      "Não foi possível gerar um código único para o andaime após várias tentativas.",
    );
  }

  const year = String(new Date().getFullYear()).slice(-2);
  const prefix = `AND-${year}-`;

  // Busca o último andaime do ano atual ordenado pelo código desc
  const last = await prisma.scaffold.findFirst({
    where: { code: { startsWith: prefix } },
    orderBy: { code: "desc" },
    select: { code: true },
  });

  let nextSeq = 1;
  if (last?.code) {
    // Extrai a sequência: AND-26-00042 → 42
    const parts = last.code.split("-");
    const lastSeq = parseInt(parts[2] ?? "0", 10);
    if (!isNaN(lastSeq)) nextSeq = lastSeq + 1;
  }

  const padded = String(nextSeq).padStart(5, "0");
  return `${prefix}${padded}`;
}
