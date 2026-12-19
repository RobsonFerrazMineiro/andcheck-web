import { getMyProfile } from "@/lib/actions/profile-actions";
import { describeAccessDevice } from "@/lib/profile";
import { getRoleLabel } from "@/lib/rbac";
import { PerfilClient, type ProfileSnapshot } from "./perfil-client";

export default async function PerfilPage() {
  const profile = await getMyProfile();
  const roleLabels =
    profile.roleNames.length > 0
      ? profile.roleNames
      : profile.roleCodes.map((roleCode: string) => getRoleLabel(roleCode));

  const snapshot: ProfileSnapshot = {
    name: profile.name,
    email: profile.email,
    companyName: profile.companyName,
    workspaceName: profile.workspaceName,
    roleLabels,
    registration: profile.registration,
    department: profile.department,
    position: profile.position,
    createdAt: profile.createdAt.toISOString(),
    recentAccesses: profile.recentAccesses.map((access) => ({
      at: access.createdAt.toISOString(),
      device: describeAccessDevice(access),
    })),
  };

  return (
    <PerfilClient
      initialProfile={snapshot}
      mustChangePassword={profile.mustChangePassword}
    />
  );
}
