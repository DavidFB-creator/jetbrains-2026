import { connection } from "next/server";
import { getLatestExplanations } from "@/lib/clase/explicaciones";
import { GruposClase } from "./GruposClase";

/** Server part of the groups panel: loads the saved explanations so they survive a reload. */
export async function GruposServidor() {
  await connection();
  return <GruposClase initialExplanations={await getLatestExplanations()} />;
}
