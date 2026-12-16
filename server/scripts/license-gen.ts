/** Sotuvchi uchun litsenziya kaliti yaratish: npm run license:gen -- professional */
import { randomBytes } from "node:crypto";
import { makeKey, PLANS, type Plan } from "../src/license.js";

const plan = (process.argv[2] ?? "professional") as Plan;
if (!(plan in PLANS)) {
  console.error(`Tarif: ${Object.keys(PLANS).join(", ")}`);
  process.exit(1);
}
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const rand = [...randomBytes(8)].map((b) => alphabet[b % alphabet.length]).join("");
console.log(makeKey(plan, rand));
process.exit(0);
