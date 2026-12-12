import {
  BlockUnit,
  StimBank,
  SubInfo,
  TaskSettings,
  TrialBuilder,
  count_down,
  mountTaskApp,
  next_trial_id,
  parsePsyflowConfig,
  reset_trial_counter,
  set_trial_context,
  type CompiledTrial,
  type Resolvable,
  type RuntimeView,
  type StimRef,
  type StimSpec,
  type TrialSnapshot
} from "psyflow-web";

import { run_trial } from "./src/run_trial";
import { stabilizeFirstTrial, summarizeOverall, summarizeBlock } from "./src/utils";

const instructionVoiceAsset = new URL("./assets/instruction_text_voice.mp3", import.meta.url).href;

type Input = Resolvable<StimRef | StimSpec | null>;

export function buildTrials(subject: Record<string, unknown>, base: TaskSettings, stimBank: StimBank,
                            generation: Record<string, unknown>): CompiledTrial[] {
  const demo = subject.preview_mode === "demo";
  const subjectId = String(subject.subject_id ?? (demo ? "demo" : "")).trim();
  if (!subjectId) throw new Error("Subject ID is required");
  const settings = TaskSettings.from_dict({
    ...base, ...(demo ? base.demo_settings as object : {}), block_seed: []
  });
  settings.add_subinfo({ subject_id: subjectId });
  const weightMap = generation.weights as Record<string, number>;
  const weights = settings.conditions.map(label => weightMap[label]);
  if (settings.total_trials !== (demo ? 10 : 270) || settings.total_blocks !== (demo ? 1 : 3)
      || settings.conditions.join(",") !== "standard,deviant,target" || settings.key_list.join(",") !== "space"
      || weights.join(",") !== "0.7,0.2,0.1" || generation.order !== "random"
      || generation.first_trial_label !== "standard" || settings.fixation_duration !== .3
      || settings.stimulus_duration !== .5 || settings.iti_duration !== .5) {
    throw new Error("Invalid visual oddball profile");
  }
  reset_trial_counter();
  const triggers = settings.triggers as Record<string, number>;
  const timeline: CompiledTrial[] = [];
  let index = 0;
  function screen(id: string, label: string, inputs: Input[], marker?: number) {
    const trial = new TrialBuilder({
      trial_id: id, condition: label, block_id: id, trial_index: index++
    }).excludeFromReduced();
    const unit = trial.unit(label).addStim(...inputs);
    set_trial_context(unit, {
      trial_id: id, phase: label, block_id: id, condition_id: label,
      valid_keys: marker == null ? ["space"] : [], deadline_s: marker == null ? null : .001,
      task_factors: { stage: label }, stim_id: marker == null ? label : "blank"
    });
    if (marker == null) unit.waitAndContinue({ keys: ["space"] });
    else unit.show({ duration: .001, onset_trigger: marker });
    timeline.push(trial.build());
  }
  function signal(name: string, id = name) {
    screen(id, name, [stimBank.get("blank")], triggers[name]);
  }
  signal("exp_onset");
  const intro: Input[] = [stimBank.get(demo ? "demo_instruction" : "instruction_text")];
  if (!demo && settings.voice_enabled) intro.push(stimBank.get("instruction_text_voice"));
  screen("instruction", "instruction_text", intro);
  for (let blockIndex = 0; blockIndex < settings.total_blocks; blockIndex++) {
    const blockId = `block_${blockIndex}`;
    const countdown = count_down({
      seconds: 3, block_id: blockId, trial_index_start: index, trial_id_prefix: `countdown_${blockId}`,
      stim: { color: "white", height: 48 }
    });
    timeline.push(...countdown.map(t => ({...t, exclude_from_reduced: true})));
    index += countdown.length;
    const block = new BlockUnit({
      block_id: blockId, block_idx: blockIndex, settings
    }).generate_conditions({ weights: weights.map(w => Math.round(w * 100)) });
    stabilizeFirstTrial(block.conditions);
    signal("block_onset", blockId + "_start");
    for (const condition of block.conditions) {
      const trial = new TrialBuilder({
        trial_id: next_trial_id(), block_id: blockId, trial_index: index++, condition
      });
      trial.setTrialState("subject_id", subjectId);
      trial.setTrialState("run_mode", demo ? "demo" : "human");
      trial.setTrialState("synthetic_fixture", demo);
      trial.setTrialState("schedule_seed", block.seed);
      run_trial(trial, condition, { settings, stimBank, block_id: blockId, block_idx: blockIndex });
      timeline.push(trial.build());
    }
    signal("block_end", blockId + "_end");
    screen(blockId + "_feedback", "block_feedback", [
      (_snapshot: TrialSnapshot, runtime: RuntimeView) => stimBank.get_and_format("block_break", {
        block_num: blockIndex + 1, total_blocks: settings.total_blocks,
        ...summarizeBlock(runtime.getReducedRows(), blockId)
      })
    ]);
  }
  screen("goodbye", "goodbye", [demo ? stimBank.get("demo_goodbye") :
    (_snapshot: TrialSnapshot, runtime: RuntimeView) => stimBank.get_and_format(
      "good_bye", summarizeOverall(runtime.getReducedRows())
    )]);
  signal("exp_end");
  return timeline;
}

export async function run(root: HTMLElement): Promise<void> {
  const config = await fetch(new URL("./config/config.yaml", import.meta.url));
  if (!config.ok) throw new Error("Could not load visual oddball configuration");
  const parsed = parsePsyflowConfig(await config.text(), import.meta.url);
  const settings = TaskSettings.from_dict(parsed.task_config);
  const subInfo = new SubInfo(parsed.subform_config);
  const stimBank = new StimBank(parsed.stim_config);
  const conditionGenerationConfig = (parsed.raw.condition_generation ?? {}) as Record<string, unknown>;

  settings.triggers = parsed.trigger_config;

  if (settings.voice_enabled) {
    stimBank.convert_to_voice("instruction_text", {
      voice: String(settings.voice_name ?? "zh-CN-YunyangNeural"),
      rate: 1,
      assetFiles: {
        instruction_text: instructionVoiceAsset
      },
      fallbackToSpeech: false
    });
  }

  await mountTaskApp({
    root,
    task_id: "H000018-oddball-mmn",
    task_name: "Oddball Task (MMN/P3)",
    task_description: "HTML preview aligned to local psyflow Oddball MMN/P3 procedure and parameters.",
    settings,
    subInfo,
    stimBank,
    buildTrials: subject => buildTrials(subject, settings, stimBank, conditionGenerationConfig)
  });
}

export default run;
export { run as main };
