import Home from "@/components/home/home";
import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

export default function UpworkHome() {
  return <Home audience="upwork" />;
}
