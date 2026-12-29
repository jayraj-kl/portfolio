import type { Metadata } from "next";
import { GoalsPage } from "@/components/goals/goals-page";

export const metadata: Metadata = {
  title: "Goals",
  robots: { index: false, follow: false },
};

// Open to anyone who has the address; it is kept out of sight by never being linked.
export default function Page() {
  return <GoalsPage />;
}
