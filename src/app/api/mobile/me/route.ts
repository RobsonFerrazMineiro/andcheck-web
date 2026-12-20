import { getMobileProfile } from "@/lib/mobile/profile";
import { mobileError, mobileRoute } from "@/lib/mobile/route";

export const GET = mobileRoute(async (access) => {
  const profile = await getMobileProfile(access.userId);
  if (!profile) return mobileError(401, "Sessão expirada. Entre novamente.", "unauthenticated");
  return Response.json({ user: profile });
});
