/**
 * Credenciais dos testes E2E. A senha nunca fica no repositório:
 * defina E2E_PASSWORD (e E2E_COMPANY_PASSWORD, se usar outra conta) no ambiente.
 */
export function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Defina a variável de ambiente ${name} para rodar os testes E2E.`);
  }
  return value;
}
