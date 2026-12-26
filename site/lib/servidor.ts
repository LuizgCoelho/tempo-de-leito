import { readFileSync } from "node:fs";
import { join } from "node:path";

/** Lê o JSON durante o build: os números já saem no HTML. */
export const ler = <T,>(nome: string): T =>
  JSON.parse(readFileSync(join(process.cwd(), "public", "dados", `${nome}.json`), "utf8"));
