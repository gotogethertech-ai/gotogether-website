import { Suspense } from "react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { MyPlansClient } from "./MyPlansClient";

export const metadata = {
  title: "My travel plans — GoTogether",
  robots: { index: false },
};

export default function MyPlansPage() {
  return (
    <>
      <Header activePath="/travel-partners" />
      <main className="flex-1 bg-surface-alt">
        <Suspense fallback={null}>
          <MyPlansClient />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
