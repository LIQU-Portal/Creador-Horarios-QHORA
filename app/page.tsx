import { academicCycles, currentAcademicCycle } from "../lib/academic";
import Home from "./home";

export const dynamic = "force-dynamic";

export default function Page() {
  const now = new Date();
  return <Home initialCycle={currentAcademicCycle(now)} cycles={academicCycles(now)} />;
}
