"use client";

import { useEffect, useState } from "react";
import { Sparkles, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface Props {
  year: number;
  month: number;
  period?: string;
}

export function AiAnalysisCard({ year, month, period }: Props) {
  const [analysis, setAnalysis] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function loadAnalysis() {
    setLoading(true);
    setError("");
    try {
      const isWeek = period === "week";
      const body: Record<string, unknown> = { year, month };
      if (isWeek) {
        const now = new Date();
        const day = now.getDay();
        const diff = day === 0 ? 6 : day - 1;
        const mon = new Date(now);
        mon.setDate(now.getDate() - diff);
        const sun = new Date(mon);
        sun.setDate(mon.getDate() + 6);
        body.period = "week";
        body.weekStart = mon.toISOString();
        body.weekEnd = sun.toISOString();
      }
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = await res.json();
        setError(err.error || "分析失败");
        return;
      }
      const data = await res.json();
      setAnalysis(data.analysis);
    } catch {
      setError("网络错误，请重试");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAnalysis();
  }, [year, month]);

  return (
    <Card className="h-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-primary" />
            AI 分析
          </CardTitle>
          <Button variant="outline" size="sm" onClick={loadAnalysis} disabled={loading}>
            {loading ? (
              <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="mr-1 h-3.5 w-3.5" />
            )}
            刷新
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error && (
          <p className="text-sm text-destructive">{error}</p>
        )}
        {loading && !analysis && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}
        {analysis ? (
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {analysis}
          </div>
        ) : !error && !loading ? (
          <p className="text-sm text-muted-foreground">分析加载中...</p>
        ) : null}
      </CardContent>
    </Card>
  );
}
