"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { PageSkeleton } from "@/components/ui";

export default function StockFishRedirectPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/fish");
  }, [router]);
  return <PageSkeleton />;
}
