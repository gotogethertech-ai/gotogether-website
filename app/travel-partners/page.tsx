import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { TravelPartnersClient } from "./TravelPartnersClient";

export const metadata = {
  title: "Find Travel Partners — GoTogether",
  description:
    "Friends busy? Find travellers heading to the same place around the same dates. Filter by travel style, age and gender, then message or follow them to plan together.",
};

export default function TravelPartnersPage() {
  return (
    <>
      <Header activePath="/travel-partners" />
      <main className="flex-1 bg-surface-alt">
        <Suspense fallback={null}>
          <TravelPartnersClient />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
