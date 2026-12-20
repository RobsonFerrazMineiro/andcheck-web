import { getMobileInspectionContext } from "@/lib/mobile/inspection-context";
import { mobileError, mobileRoute } from "@/lib/mobile/route";
import { getMobileProfile } from "@/lib/mobile/profile";

export const GET = mobileRoute(async (access) => {
  const profile = await getMobileProfile(access.userId);
  if (!profile?.permissions.inspect) {
    return mobileError(403, "Seu perfil não pode registrar inspeções.", "forbidden");
  }
  return Response.json(await getMobileInspectionContext(access));
});
