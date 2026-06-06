"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export function PeriodToggle() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const period = searchParams.get("period") || "month";

  return (
    <Tabs
      value={period}
      onValueChange={(v) => {
        const params = new URLSearchParams(searchParams.toString());
        if (v === "week") params.set("period", "week");
        else params.delete("period");
        router.push(`/dashboard?${params.toString()}`);
      }}
    >
      <TabsList>
        <TabsTrigger value="month">本月</TabsTrigger>
        <TabsTrigger value="week">本周</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
