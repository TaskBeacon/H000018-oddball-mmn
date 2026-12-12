import { expect, it } from "vitest";
import { parsePsyflowConfig, StimBank, TaskSettings } from "psyflow-web";
import source from "../config/config.yaml?raw";
import { buildTrials } from "../main.ts";
import { classifyOutcome } from "../src/run_trial.ts";
import { summarizeBlock, summarizeOverall } from "../src/utils.ts";

const parsed = parsePsyflowConfig(source);
const base = TaskSettings.from_dict(parsed.task_config);
base.triggers = parsed.trigger_config;
const bank = new StimBank(parsed.stim_config);
const compile = demo => buildTrials({subject_id: 123, preview_mode: demo ? "demo" : "human"},
  base, bank, parsed.raw.condition_generation);

it("separates demonstration and human schedules without exporting screens", () => {
  for (const demo of [false, true, false]) {
    const timeline = compile(demo);
    const rows = timeline.filter(t => !t.exclude_from_reduced);
    expect(rows).toHaveLength(demo ? 10 : 270);
    expect(new Set(timeline.map(t => t.trial_id)).size).toBe(timeline.length);
    const size = demo ? 10 : 90;
    for (let i=0; i<rows.length; i+=size) {
      const block = rows.slice(i,i+size);
      const labels = block.map(t=>t.condition);
      expect(labels[0]).toBe("standard");
      expect(base.conditions.map(k=>labels.filter(l=>l===k).length))
        .toEqual(demo ? [7,2,1] : [63,18,9]);
      if (!demo) {
        expect(block[0].trial_state.schedule_seed).toBe([73105,10839,84652][i/size]);
        expect(labels.slice(0,15).map(k=>k[0]).join("")).toBe(
          ["sssdsssssdssdds", "ssssssstssssdss", "sdtdsssssssssst"][i/size]);
      }
    }
    for (const row of rows) {
      expect(row.trial_state).toMatchObject({subject_id:"123", synthetic_fixture:demo,
        run_mode:demo?"demo":"human",schedule_seed:expect.any(Number)});
      expect(row.units.map(u=>u.unit_label)).toEqual(["fixation","stimulus","iti"]);
      const unit = row.units[1];
      expect(unit.response_cfg.terminate_on_response).toBe(false);
      expect(unit.duration).toBe(.5);
      expect(unit.onset_trigger).toBe(40+base.conditions.indexOf(row.condition));
    }
  }
});

it("distinguishes all four response outcomes and includes both non-target types", () => {
  const rows = [["target","space"],["target",null],["deviant","space"],["standard",null]]
    .map(([condition,key])=>({condition,block_id:"b",...classifyOutcome(condition,key,["space"])}));
  expect(rows.map(r=>r.outcome)).toEqual(["hit","miss","false_alarm","correct_rejection"]);
  expect(summarizeOverall(rows)).toEqual({overall_accuracy:.5,target_hit_rate:.5,false_alarm_rate:.5});
  expect(summarizeBlock(rows,"b")).toEqual(summarizeOverall(rows));
});

it("rejects invalid research lengths", () => {
  expect(()=>buildTrials({subject_id:123},{...base,total_trials:10},bank,parsed.raw.condition_generation)).toThrow();
});
