import type { Metadata } from "next";
import PrivacyView from "@/components/PrivacyView";

export const metadata: Metadata = {
  title: "Privacy · WetinIOwe",
  description: "What WetinIOwe does with your bank statement: it stays in your browser.",
};

export default function PrivacyPage() {
  return <PrivacyView />;
}
