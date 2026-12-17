import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  Minus,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DealPredictionResult } from "@/lib/analytics/predictive";

export function DealPredictionCard({
  prediction,
}: {
  prediction: DealPredictionResult;
}) {
  const riskVariant =
    prediction.riskLevel === "HIGH"
      ? "destructive"
      : prediction.riskLevel === "MEDIUM"
        ? "warning"
        : "success";

  return (
    <Card className="border-indigo-200/80">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-brand" />
            <CardTitle className="text-base">
              Predictive Sales Intelligence
            </CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {prediction.isInactive && (
              <Badge variant="warning" className="gap-1">
                <AlertTriangle className="h-3 w-3" />
                Inactive 14d+
              </Badge>
            )}
            <Badge variant={riskVariant}>{prediction.riskLevel} RISK</Badge>
          </div>
        </div>
        <CardDescription>
          Explainable conversion estimate calculated from stage, org win rate, and activity hygiene.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Probability Bar */}
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Estimated Win Probability
            </span>
            <span className="text-xl font-semibold text-foreground">
              {prediction.estimatedProbability}%
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
            <div
              className="h-full rounded-full bg-brand transition-all"
              style={{ width: `${prediction.estimatedProbability}%` }}
            />
          </div>
        </div>

        {/* Factor Breakdown */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Explainable Signal Factors
          </p>
          <div className="space-y-1.5">
            {prediction.factors.map((factor, idx) => (
              <div
                key={idx}
                className="flex items-start justify-between gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs"
              >
                <div className="flex items-start gap-2">
                  {factor.direction === "positive" ? (
                    <ArrowUpRight className="h-3.5 w-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  ) : factor.direction === "negative" ? (
                    <ArrowDownRight className="h-3.5 w-3.5 text-destructive shrink-0 mt-0.5" />
                  ) : (
                    <Minus className="h-3.5 w-3.5 text-muted-foreground shrink-0 mt-0.5" />
                  )}
                  <div>
                    <p className="font-medium text-foreground">{factor.label}</p>
                    <p className="text-muted-foreground">{factor.detail}</p>
                  </div>
                </div>
                {factor.impact !== 0 && (
                  <span
                    className={
                      factor.direction === "positive"
                        ? "font-mono font-semibold text-emerald-700 shrink-0"
                        : factor.direction === "negative"
                          ? "font-mono font-semibold text-destructive shrink-0"
                          : "font-mono text-muted-foreground shrink-0"
                    }
                  >
                    {factor.impact > 0 ? `+${factor.impact}%` : `${factor.impact}%`}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Recommended Next Actions */}
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Recommended Next Actions
          </p>
          <ul className="list-disc pl-4 space-y-1 text-xs text-foreground">
            {prediction.recommendations.map((rec, idx) => (
              <li key={idx}>{rec}</li>
            ))}
          </ul>
        </div>

        {/* Disclaimer */}
        <div className="flex items-start gap-2 rounded-lg bg-muted/50 p-2.5 text-[11px] text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          <span>{prediction.disclaimer}</span>
        </div>
      </CardContent>
    </Card>
  );
}
