import checklistTemplate from "@/lib/checklist-template";
import { mobileRoute } from "@/lib/mobile/route";

/** Itens do checklist NR-18 / NR-35 / NBR 6494, iguais aos do site. */
export const GET = mobileRoute(async () =>
  Response.json({ categories: checklistTemplate }),
);
