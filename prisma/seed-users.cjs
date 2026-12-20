// node prisma/seed-users.cjs
require("dotenv/config");
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const rbacData = require("../src/lib/rbac-data.json");
const signaturePolicyData = require("../src/lib/signature-policy-data.json");

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });
const DEFAULT_COMPANY_ID = "company-hydro-alunorte";
const DEFAULT_WORKSPACE_ID = "workspace-hydro-murucupi";

async function seedRbac() {
  const permissions = new Map();
  for (const permission of rbacData.permissions) {
    const record = await prisma.permission.upsert({
      where: { code: permission.code },
      update: { name: permission.name },
      create: permission,
    });
    permissions.set(record.code, record);
  }

  const roles = new Map();
  for (const role of rbacData.roles) {
    const record = await prisma.role.upsert({
      where: { code: role.code },
      update: { name: role.name, is_system: true },
      create: { ...role, is_system: true },
    });
    roles.set(record.code, record);
  }

  for (const [roleCode, permissionCodes] of Object.entries(
    rbacData.rolePermissions,
  )) {
    const role = roles.get(roleCode);
    if (!role) continue;

    const effectivePermissionCodes = permissionCodes.includes("*")
      ? rbacData.permissions.map((permission) => permission.code)
      : permissionCodes;

    for (const permissionCode of effectivePermissionCodes) {
      const permission = permissions.get(permissionCode);
      if (!permission) continue;

      await prisma.rolePermission.upsert({
        where: {
          role_id_permission_id: {
            role_id: role.id,
            permission_id: permission.id,
          },
        },
        update: {},
        create: {
          role_id: role.id,
          permission_id: permission.id,
        },
      });
    }
  }

  return { roles, permissions };
}

async function seedSignaturePolicies() {
  for (const policy of signaturePolicyData.policies) {
    const record = await prisma.inspectionSignaturePolicy.upsert({
      where: { id: `seed-${policy.name}` },
      update: {
        name: policy.name,
        description: policy.description,
        is_default: policy.isDefault,
        is_active: true,
      },
      create: {
        id: `seed-${policy.name}`,
        name: policy.name,
        description: policy.description,
        is_default: policy.isDefault,
        is_active: true,
      },
    });

    for (const requirement of policy.requirements) {
      await prisma.inspectionSignatureRequirement.upsert({
        where: {
          policy_id_role_code: {
            policy_id: record.id,
            role_code: requirement.roleCode,
          },
        },
        update: {
          label: requirement.label,
          sort_order: requirement.sortOrder,
          min_count: 1,
          is_required: true,
        },
        create: {
          policy_id: record.id,
          role_code: requirement.roleCode,
          label: requirement.label,
          sort_order: requirement.sortOrder,
          min_count: 1,
          is_required: true,
        },
      });
    }
  }
}

function requiredEnv(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Defina a variável de ambiente ${name} antes de rodar o seed (a senha não fica no repositório).`,
    );
  }
  return value;
}

async function main() {
  const adminPassword = requiredEnv("SEED_ADMIN_PASSWORD");
  const inspectorPassword =
    process.env.SEED_INSPECTOR_PASSWORD || adminPassword;
  const { roles, permissions } = await seedRbac();
  await seedSignaturePolicies();
  const hash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@andcheck.com.br" },
    update: {},
    create: {
      name: "Administrador",
      email: "admin@andcheck.com.br",
      password_hash: hash,
      role: "admin",
      companyId: DEFAULT_COMPANY_ID,
      workspaceId: DEFAULT_WORKSPACE_ID,
    },
  });

  const inspector = await prisma.user.upsert({
    where: { email: "inspetor@andcheck.com.br" },
    update: {},
    create: {
      name: "Joao Inspetor",
      email: "inspetor@andcheck.com.br",
      password_hash: await bcrypt.hash(inspectorPassword, 12),
      role: "inspector",
      companyId: DEFAULT_COMPANY_ID,
      workspaceId: DEFAULT_WORKSPACE_ID,
    },
  });

  const testUsers = [];
  for (const testUser of [
    {
      name: "SUPER_ADMIN",
      email: "super.admin@andcheck.com.br",
      roleCode: "SUPER_ADMIN",
      company: "Hydro Alunorte",
      companyId: DEFAULT_COMPANY_ID,
    },
    {
      name: "HSE_HYDRO",
      email: "hse.hydro@andcheck.com.br",
      roleCode: "HSE_HYDRO",
      company: "Hydro Alunorte",
      companyId: DEFAULT_COMPANY_ID,
    },
    {
      name: "ADMIN_EMPRESA_KW",
      email: "admin.kw@andcheck.com.br",
      roleCode: "ADMIN_EMPRESA",
      company: "KW Brasil",
      companyId: "company-kw-brasil",
    },
    {
      name: "ADMIN_EMPRESA_MONTISOL",
      email: "admin.montisol@andcheck.com.br",
      roleCode: "ADMIN_EMPRESA",
      company: "Montisol",
      companyId: "company-montisol",
    },
  ]) {
    const user = await prisma.user.upsert({
      where: { email: testUser.email },
      update: {
        name: testUser.name,
        company: testUser.company,
        companyId: testUser.companyId,
        workspaceId: DEFAULT_WORKSPACE_ID,
        is_active: true,
      },
      create: {
        name: testUser.name,
        email: testUser.email,
        password_hash: hash,
        role: testUser.roleCode === "SUPER_ADMIN" ? "admin" : "inspector",
        company: testUser.company,
        companyId: testUser.companyId,
        workspaceId: DEFAULT_WORKSPACE_ID,
      },
    });
    testUsers.push({ user, roleCode: testUser.roleCode });
  }

  const defaultAssignments = [
    { user: admin, roleCode: "SUPER_ADMIN" },
    { user: inspector, roleCode: "HSE_EMPRESA" },
    ...testUsers,
  ];

  for (const assignment of defaultAssignments) {
    const role = roles.get(assignment.roleCode);
    if (!role) continue;

    await prisma.userRole.upsert({
      where: {
        user_id_role_id: {
          user_id: assignment.user.id,
          role_id: role.id,
        },
      },
      update: {},
      create: {
        user_id: assignment.user.id,
        role_id: role.id,
      },
    });
  }

  console.log("RBAC criado:");
  console.log(`   ${roles.size} perfis`);
  console.log(`   ${permissions.size} permissoes`);
  console.log(`   ${signaturePolicyData.policies.length} politica(s) de assinatura`);
  console.log("Usuarios criados (senha = SEED_ADMIN_PASSWORD; inspetor = SEED_INSPECTOR_PASSWORD, se definida):");
  console.log("   admin@andcheck.com.br");
  console.log("   inspetor@andcheck.com.br");
  console.log("   super.admin@andcheck.com.br");
  console.log("   hse.hydro@andcheck.com.br");
  console.log("   admin.kw@andcheck.com.br");
  console.log("   admin.montisol@andcheck.com.br");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
