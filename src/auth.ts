import { DEFAULT_COMPANY_ID, DEFAULT_WORKSPACE_ID } from "@/lib/multi-company";
import { resolveAuditRequestContext } from "@/lib/audit-context";
import { isLoginLocked, recordFailedLogin } from "@/lib/login-attempts";
import {
  createSessionKey,
  LEGACY_TEMPORARY_PASSWORD,
} from "@/lib/password-security";
import { prisma } from "@/lib/prisma";
import { AuditAction, AuditEntityType } from "@prisma/client";
import bcrypt from "bcryptjs";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

export const { handlers, signIn, signOut, auth } = NextAuth({
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  trustHost: true,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 12,
    updateAge: 60 * 30,
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    Credentials({
      name: "credentials",
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        const email = String(credentials.email).trim().toLowerCase();
        const password = String(credentials.password);
        if (email.length > 254 || password.length > 256) return null;

        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.is_active) return null;

        // Depois de várias senhas erradas, a conta fica bloqueada por 15 min,
        // mesmo que a próxima senha esteja certa.
        if (await isLoginLocked(user.id)) return null;

        const valid = await bcrypt.compare(password, user.password_hash);
        if (!valid) {
          const requestContext = await resolveAuditRequestContext().catch(
            () => null,
          );
          await recordFailedLogin(user, requestContext ?? {});
          return null;
        }

        // A senha fixa antiga é pública: quem ainda entra com ela é levado a
        // criar uma senha nova antes de usar o sistema.
        if (password === LEGACY_TEMPORARY_PASSWORD && !user.must_change_password) {
          await prisma.user
            .update({
              where: { id: user.id },
              data: { must_change_password: true },
            })
            .catch((error: unknown) => {
              console.error("Falha ao marcar troca de senha obrigatória:", error);
            });
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          companyId: user.companyId,
          workspaceId: user.workspaceId,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        // Hora e identificador do login: sessões anteriores à última troca de
        // senha caem (ver isSessionRevoked em src/lib/password-security.ts).
        token.loginAt = Date.now();
        token.sessionKey = createSessionKey();
        token.id = user.id;
        token.role = (user as { role?: string }).role;
        token.companyId = (user as { companyId?: string }).companyId;
        token.workspaceId = (user as { workspaceId?: string }).workspaceId;
      }
      return token;
    },
    async session({ session, token }) {
      if (token) {
        session.user.id = token.id as string;
        (session.user as { role?: string }).role = token.role as string;
        (session as { loginAt?: number }).loginAt =
          typeof token.loginAt === "number" ? token.loginAt : undefined;
        (session as { sessionKey?: string }).sessionKey =
          typeof token.sessionKey === "string" ? token.sessionKey : undefined;
      }
      return session;
    },
  },
  events: {
    async signIn({ user }) {
      try {
        const requestContext = await resolveAuditRequestContext();
        const dbUser = await prisma.user.findFirst({
          where: {
            OR: [
              ...(user.id ? [{ id: user.id }] : []),
              ...(user.email ? [{ email: user.email }] : []),
            ],
          },
          include: {
            roles: {
              include: { role: true },
              orderBy: { assigned_at: "asc" },
            },
          },
        });
        await prisma.auditLog.create({
          data: {
            userId: dbUser?.id ?? user.id ?? null,
            userName: dbUser?.name ?? user.name ?? user.email ?? null,
            userRole: dbUser?.roles[0]?.role.code ?? null,
            sessionId: requestContext.sessionId,
            entityType: AuditEntityType.USER,
            entityId: dbUser?.id ?? user.id ?? null,
            entityLabel: dbUser?.email ?? user.email ?? user.name ?? null,
            action: AuditAction.LOGIN,
            description: `${dbUser?.email ?? user.email ?? user.name ?? "Usuário"} acessou o AndCheck`,
            ipAddress: requestContext.ipAddress,
            userAgent: requestContext.userAgent,
            browserName: requestContext.browserName,
            osName: requestContext.osName,
            deviceType: requestContext.deviceType,
            companyId: dbUser?.companyId ?? DEFAULT_COMPANY_ID,
            workspaceId: dbUser?.workspaceId ?? DEFAULT_WORKSPACE_ID,
          },
        });
      } catch (error) {
        console.error("Login audit failed:", error);
        // Login não deve falhar se a auditoria estiver indisponível.
      }
    },
    async signOut(message) {
      try {
        const requestContext = await resolveAuditRequestContext();
        const token = "token" in message ? message.token : null;
        await prisma.auditLog.create({
          data: {
            userId: typeof token?.id === "string" ? token.id : null,
            userName:
              typeof token?.name === "string"
                ? token.name
                : typeof token?.email === "string"
                  ? token.email
                : null,
            userRole: typeof token?.role === "string" ? token.role : null,
            sessionId: requestContext.sessionId,
            entityType: AuditEntityType.USER,
            entityId: typeof token?.id === "string" ? token.id : null,
            entityLabel: typeof token?.email === "string" ? token.email : null,
            action: AuditAction.LOGOUT,
            description: "Usuário encerrou a sessão no AndCheck",
            ipAddress: requestContext.ipAddress,
            userAgent: requestContext.userAgent,
            browserName: requestContext.browserName,
            osName: requestContext.osName,
            deviceType: requestContext.deviceType,
            companyId:
              typeof token?.companyId === "string"
                ? token.companyId
                : DEFAULT_COMPANY_ID,
            workspaceId:
              typeof token?.workspaceId === "string"
                ? token.workspaceId
                : DEFAULT_WORKSPACE_ID,
          },
        });
      } catch {
        // Logout não deve falhar se a auditoria estiver indisponível.
      }
    },
  },
});
