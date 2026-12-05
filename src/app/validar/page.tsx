import type { Metadata } from "next";
import { ValidationRunner } from "./ValidationRunner";

export const metadata: Metadata = { title: "Validar precisión · Toc Toc" };

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-8 sm:py-14">
      <ValidationRunner />
    </div>
  );
}
