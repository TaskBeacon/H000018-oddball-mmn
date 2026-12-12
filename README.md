# H000018 Visual Oddball (MMN/P3)

This browser task uses a white circle (standard), a yellow triangle (deviant) and a red star (target). Press space only for the star. The 300 ms fixation, 500 ms symbol and 500 ms fixation ITI are nominal durations. The first space press is scored without shortening symbol exposure.

## Sessions

Open `?task=H000018-oddball-mmn` in the PsyFlow Web host. Human registration compiles three 90-trial blocks. Each contains 63 standards, 18 deviants and 9 targets. The first standard is moved to position one after the framework shuffles the block. The base seed is 2025 across participants. Demo details select a separate 10-trial block (7/2/1) with its own seed and instructions. Instructions, countdown, markers and summaries are excluded from reduced results.

## Data and validation

Keep participant records with `run_mode=human` and `synthetic_fixture=false`. Every trial carries `subject_id` and `schedule_seed`. Use `response_rt` in seconds for presses and `outcome` for the four response categories. No response on a circle or triangle is a correct rejection. The hit rate denominator is all targets. False alarms are divided by all non-targets. Use the task-level `accuracy` field for scoring. Browser keyboard events and mock triggers cannot establish display or EEG timing. Color, shape and rarity vary together.

Protocol tests in tests/protocol.test.js exercise both profiles, early-key behavior, seed parity with the Python schedule and summary scoring. Use Vitest with the host psyflow-web alias. The existing optional narration is disabled. Stimuli use text glyphs, so confirm font rendering and monitor parameters on the acquisition device.
