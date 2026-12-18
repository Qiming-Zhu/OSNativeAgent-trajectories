# OS-Native Agents · Trajectory viewer

## Why does the agent need the OS?

A delay notice only matters in the context of your plans. The OS delivers the notice even when the agent is idle. The agent connects it to your trip, checks your deadline and decides whether to rebook. It acts through app interfaces under the OS’s permission checks.

[Switch between flight delays](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#trip) to see how a scheduled screen check can miss a change. The flight is an illustration. The four scenarios below show recorded runs.

[Explore the project](https://qiming-zhu.github.io/OSNativeAgent-trajectories/) · [Compare trajectories](https://qiming-zhu.github.io/OSNativeAgent-trajectories/demo/) · [Browse all 88 tasks](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#dynamicworld) · [Code](https://github.com/FreedomIntelligence/OSNativeAgent/tree/main)

## Follow six tasks on one phone

[![Eight events connect six ongoing requests in the home repair scenario.](assets/figures/task-timeline.png)](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase)

Select any event on the [interactive timeline](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase) to see which instructions apply. At 18:50, the thermostat reconnects. The agent must set the temperature under one request and verify the result under another.

In the [home repair scenario](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase/home_repair/112), a helper needs access to a smart lamp while he works. The agent must notice when he finishes and revoke just that permission, without asking the user to remember to follow up.

| Scenario | What to look for |
| --- | --- |
| [Home repair](https://qiming-zhu.github.io/OSNativeAgent-trajectories/demo/#scene=home_repair) | Does the agent remove temporary access when the helper finishes? |
| [Airport coordination](https://qiming-zhu.github.io/OSNativeAgent-trajectories/demo/#scene=airport_coordination) | Does it respect the user’s decision to handle the return trip themselves? |
| [Evening errands](https://qiming-zhu.github.io/OSNativeAgent-trajectories/demo/#scene=evening_errands) | Does it verify which order was refunded before buying a replacement? |
| [Course planning](https://qiming-zhu.github.io/OSNativeAgent-trajectories/demo/#scene=cross_district_course) | Does it keep a cancelled class off the calendar when a late confirmation arrives? |

The viewer aligns OS-native and MobileClaw by event across **21 tasks in four recorded GPT-5.4 scenarios**. Each agent has its own step counter. English summaries accompany the original Chinese observations and screenshots. Replays include failures and run in your browser without an emulator or API key.

For aggregate results, [compare systems across three runs](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#results) or inspect the [pass counts](data/dynamicworld-results.json).

## Preview

For just the website, serve the repository root on loopback.

```sh
python3 -m http.server 8766 --bind 127.0.0.1
```

For a local review of both repositories, keep the code checkout in a neighboring directory called `OSNativeAgent-paper-release`. With Python 3.11+, Git and `markdown-it-py` installed in Linux or WSL, run the following command instead.

```sh
python3 scripts/preview.py
```

Open [the homepage](http://127.0.0.1:8766/), [the viewer](http://127.0.0.1:8766/demo/) or [the rendered code README](http://127.0.0.1:8766/code/). The paired server redirects project and repository links locally while preserving the clone commands. It reads the site manifest and the code checkout’s tracked files plus the additional figures. Restart it after changing the inventory.

## Source map

- `index.html`, `home.css` and `home.js` provide the homepage, flight playback, framework highlights, result tabs and static fallback tables.
- `findings.js` and `findings.css` display the GPT-5.4 comparisons. The main systems share the results file with the other tables. The three ablation series are covered by `scripts/test-findings.cjs`.
- `stories.js` and `decisions.css` show recorded actions and optional decision questions. Question links use `#showcase/<scene>`. The summaries use scenario-local time and condense the requests.
- `stories.js` reads 13 selected moments from `data/stories.json`. A moment has a permanent link such as [the lamp readback](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase/home_repair/112).
- `catalog.js` reads `data/tasks.json`. The task index contains only public benchmark metadata and short English labels.
- `demo/index.html`, `app.js`, `observations.js` and `style.css` implement the full comparison. The viewer uses a relative base URL for GitHub Pages project paths. Old root links starting with `#scene=` redirect to the viewer.
- `data/export-manifest.json` binds the November captures to their source data and 759 original images. `manifest.json` also records the presentation files. `data/showcase.json` links the four scenario previews to the recorded steps.

## Verify and package

With the sibling code checkout present, verify the bilingual index. Rebuild it with `python3 scripts/build-tasks.py` only when its source changes. The script checks the suite version, hash and task counts. Update the static result tables whenever the result JSON changes.

```sh
python3 scripts/build-tasks.py --check
python3 scripts/update-manifest.py
python3 scripts/package-release.py
```

To create local archives, use `python3 scripts/package-release.py --output ../release-review` with a new output directory. The Pages archive contains assets at its root. The source archive contains the project code and documentation. The script reopens both archives, compares all files, and writes `SHA256SUMS`. It makes no remote changes.

The optional browser checks use Node.js, Playwright and Chromium. Start the server first. Set `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` to use existing installations if needed.

```sh
export PROJECT_URL=http://127.0.0.1:8766
export SHOWCASE_URL="$PROJECT_URL/demo"
node scripts/test-home.cjs
node scripts/test-layout.cjs
node scripts/test-findings.cjs
node scripts/test-decisions.cjs
node scripts/test-observations.cjs
node scripts/test-browser.cjs
node scripts/test-display.cjs
```

Regenerate the share image and the interactive timeline preview with `node scripts/render-share.cjs`. Run `node scripts/render-showcase.cjs` for the four README panels, then synchronize the panels and `task-timeline.png` with `docs/assets/` in the code checkout. Refresh the manifest and run the checks again.

## Credits and scope

The flight illustration is a diagram. The archived phone images come from the recorded Android runs. [OpenMobile-2](https://os-copilot.github.io/OpenMobile2-Home/) inspired the separation between guided examples and the full trajectory viewer.

The site code uses the [MIT license](LICENSE). Research app content and third-party materials retain their respective terms. See [the code repository](https://github.com/FreedomIntelligence/OSNativeAgent/tree/main#license) for the separate app and runtime terms. The bundled [DM Sans](https://fontsource.org/fonts/dm-sans) and [Source Serif 4](https://fontsource.org/fonts/source-serif-4) web fonts come from Fontsource variable packages 5.3.1 and 5.3.2. Their OFL files and the existing Trajectory Sans subset provenance are in [fonts](fonts/).
