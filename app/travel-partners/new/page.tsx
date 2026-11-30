import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NewPlanClient } from "./NewPlanClient";

export const metadata = {
  title: "Post a travel plan — GoTogether",
  description: "Tell travellers where you want to go and roughly when. We'll notify you when someone with overlapping dates is going too.",
};

export default function NewPlanPage() {
  return (
    <>
      <Header activePath="/travel-partners" />
      <main className="flex-1 bg-surface-alt">
        <Suspense fallback={null}>
          <NewPlanClient />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
