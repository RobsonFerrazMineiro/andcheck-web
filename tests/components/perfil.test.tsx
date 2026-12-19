import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  changeMyPassword: vi.fn(),
  cache: vi.fn(),
}));

vi.mock("@/lib/actions/profile-actions", () => ({
  changeMyPassword: mocks.changeMyPassword,
}));
vi.mock("@/lib/offline/use-offline-snapshot-cache", () => ({
  useOfflineSnapshotCache: mocks.cache,
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/perfil",
  useRouter: () => ({ refresh: vi.fn(), replace: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { PerfilClient, type ProfileSnapshot } from "@/app/(dashboard)/perfil/perfil-client";

const profile: ProfileSnapshot = {
  name: "Ana Souza",
  email: "ana@x.com",
  companyName: "Empresa X",
  workspaceName: "Obra 1",
  roleLabels: ["HSE da Contratante"],
  registration: "123",
  department: null,
  position: "Técnica de segurança",
  createdAt: "2026-01-10T12:00:00Z",
  recentAccesses: [
    { at: "2026-12-19T12:00:00Z", device: "Chrome no Windows (Computador)" },
    { at: "2026-12-18T12:00:00Z", device: "Safari no iOS (Celular)" },
  ],
};

function renderPage(data: unknown[] = [profile], offline = false) {
  mocks.cache.mockReturnValue({ data, isOfflineFallback: offline, lastCachedAt: undefined });
  return render(<PerfilClient initialProfile={profile} />);
}

describe("Meu Perfil", () => {
  it("mostra iniciais, dados funcionais, acesso anterior e link para notificações", () => {
    renderPage();
    expect(screen.getByText("AS")).toBeInTheDocument();
    expect(screen.getByText("Técnica de segurança")).toBeInTheDocument();
    expect(screen.getByText("Não informado")).toBeInTheDocument();
    expect(screen.getAllByText("Safari no iOS (Celular)").length).toBeGreaterThan(0);
    expect(screen.getByText("Mais recente")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /notificações/i })).toHaveAttribute(
      "href",
      "/perfil/notificacoes",
    );
    expect(screen.queryByText(/Status/)).not.toBeInTheDocument();
  });

  it("aguenta cache offline de versão antiga sem os campos novos", () => {
    const { name, email, companyName, workspaceName, roleLabels, createdAt } = profile;
    renderPage([{ name, email, companyName, workspaceName, roleLabels, createdAt }], true);
    expect(screen.getByText("Nenhum acesso registrado ainda.")).toBeInTheDocument();
    expect(screen.getByText(/conecte-se à internet/i)).toBeInTheDocument();
  });

  it("mostra o erro embaixo do campo e mantém o que foi digitado", async () => {
    mocks.changeMyPassword.mockResolvedValue({
      status: "error",
      field: "currentPassword",
      message: "Senha atual incorreta.",
    });
    renderPage();
    const atual = screen.getByLabelText("Senha atual");
    fireEvent.change(atual, { target: { value: "errada123" } });
    fireEvent.click(screen.getByRole("button", { name: "Mostrar senha atual" }));
    expect(atual).toHaveAttribute("type", "text");

    fireEvent.click(screen.getByRole("button", { name: /alterar senha/i }));

    await waitFor(() => {
      expect(screen.getByText("Senha atual incorreta.")).toBeInTheDocument();
    });
    expect(atual).toHaveAttribute("aria-invalid", "true");
    expect(atual).toHaveValue("errada123");

    fireEvent.input(atual, { target: { value: "errada1234" } });
    expect(screen.queryByText("Senha atual incorreta.")).not.toBeInTheDocument();
  });
});
