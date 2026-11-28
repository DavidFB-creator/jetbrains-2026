import { connection } from "next/server";
import { getLatestPlan } from "@/lib/clase/para-manana";
import { ParaManana } from "./ParaManana";

/** Server part of «Para mañana»: loads the latest saved plan so it survives a reload. */
export async function ParaMananaServidor() {
  await connection();
  return <ParaManana initial={await getLatestPlan()} />;
}
