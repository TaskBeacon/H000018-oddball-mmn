import type { ReducedTrialRow } from "psyflow-web";

export function stabilizeFirstTrial(sequence: string[]): void {
  const index = sequence.indexOf("standard");
  if (index < 0) throw new Error("Oddball block requires a standard");
  [sequence[0], sequence[index]] = [sequence[index], sequence[0]];
}

function computeMetrics(rows: ReducedTrialRow[]): {
  overall_accuracy: number;
  target_hit_rate: number;
  false_alarm_rate: number;
} {
  if (rows.length === 0) {
    return {
      overall_accuracy: 0,
      target_hit_rate: 0,
      false_alarm_rate: 0
    };
  }
  const overallAccuracy =
    rows.filter((row) => row.accuracy === true).length / rows.length;
  const targetRows = rows.filter((row) => String(row.condition) === "target");
  const nonTargetRows = rows.filter((row) => String(row.condition) !== "target");
  const targetHitRate =
    targetRows.length === 0
      ? 0
      : targetRows.filter((row) => row.outcome === "hit").length / targetRows.length;
  const falseAlarmRate =
    nonTargetRows.length === 0
      ? 0
      : nonTargetRows.filter((row) => row.outcome === "false_alarm").length /
        nonTargetRows.length;
  return {
    overall_accuracy: overallAccuracy,
    target_hit_rate: targetHitRate,
    false_alarm_rate: falseAlarmRate
  };
}

export function summarizeBlock(
  rows: ReducedTrialRow[],
  blockId: string
): {
  overall_accuracy: number;
  target_hit_rate: number;
  false_alarm_rate: number;
} {
  return computeMetrics(rows.filter((row) => row.block_id === blockId));
}

export function summarizeOverall(rows: ReducedTrialRow[]): {
  overall_accuracy: number;
  target_hit_rate: number;
  false_alarm_rate: number;
} {
  return computeMetrics(rows);
}
