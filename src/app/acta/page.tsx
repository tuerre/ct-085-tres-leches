import type { Metadata } from "next";
import { ActaView } from "./ActaView";

export const metadata: Metadata = { title: "Acta de observaciones · Toc Toc" };

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
      <ActaView />
    </div>
  );
}
