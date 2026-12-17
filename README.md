# OS-Native Agents

**Autonomous Task Management in the Dynamic Mobile World**
Qiming Zhu · Shunian Chen · Wentao Ge · Zhengyang Tang · Xiaoguang Li · Pinjia He · Benyou Wang

[Read the preprint](paper.pdf) · [Project page](https://qiming-zhu.github.io/OSNativeAgent-trajectories/) · [Showcase](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase) · [Trajectory viewer](https://qiming-zhu.github.io/OSNativeAgent-trajectories/demo/) · [Code](https://github.com/FreedomIntelligence/OSNativeAgent/tree/paper-release)

**Delegate once. Stay on track.** Two orders cost $39.99 each. A refund arrives just before the travel adapter order is cancelled. Should the agent buy a replacement now? [Try the decision](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase) and check both recordings.

[![Two orders. One refund. Choose whether to buy the replacement or wait.](assets/figures/refund-decision.png)](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase)

This repository serves the paper website and the recorded GPT-5.4 comparisons. All interactions run in the browser using local files. Visitors need no Android device, model, API key or build step.

## Explore

| Question | Entry point |
| --- | --- |
| What changes after the first booking? | [Figure 1](paper.pdf#page=2) and the three flight states at the top of the homepage. The phone illustration follows the example in the paper. |
| What did the agents actually do? | [Four archived comparisons](data/showcase.json) covering 21 tasks. The viewer aligns OS-native and MobileClaw by scenario event. Each system has its own step counter. |
| Which tasks are in the benchmark? | [The searchable index](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#dynamicworld) includes all 88 tasks across 16 scenarios, Chinese source titles and short English descriptions. Choose **With replay** for the 21 tasks shown in the viewer. |
| What if the task changes several times? | [Compare systems and ablations](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#results) for four groups of tasks with different numbers of later events. The three complete systems each ran three times. Each ablation ran once. |
| How were the averages calculated? | [Results and pass counts](data/dynamicworld-results.json) for three runs per model and system. The paper reports the main results in Table 2, ablations in Table 3 and continuation in Table 4. |

The four cases illustrate individual runs. They include failed tasks. English summaries guide the reader through original Chinese observations and captured screens. Every selected step links to the source comparison. The heading and citation identify the current preprint.

## Preview

For just the website, serve the repository root on loopback.

```sh
python3 -m http.server 8766 --bind 127.0.0.1
```

For a local review of both repositories, keep the code checkout in a neighboring directory called `OSNativeAgent-paper-release`. With Python 3.11+, Git and `markdown-it-py` installed in Linux or WSL, run the following command instead.

```sh
python3 scripts/preview.py
```

Open [the homepage](http://127.0.0.1:8766/), [the viewer](http://127.0.0.1:8766/demo/) or [the rendered code README](http://127.0.0.1:8766/code/). The paired server redirects project and repository links locally while preserving the published citation and clone commands. It reads the site manifest and the code checkout’s tracked files plus the named new paper assets. Restart it after changing the inventory.

## Source map

- `index.html`, `home.css` and `home.js` provide the article, flight playback, Figure 2 highlights, result tabs and static fallback tables.
- `findings.js` and `findings.css` display the GPT-5.4 comparisons from Table 3. The main systems share the results file with the other tables. The three ablation series are transcribed from the paper and covered by `scripts/test-findings.cjs`.
- `stories.js` and `decisions.css` present four questions before revealing the recorded outcomes. Question links use `#showcase/<scene>`. The summaries use scenario-local time and condense the requests.
- `stories.js` reads 13 selected moments from `data/stories.json`. A moment has a permanent link such as [the lamp readback](https://qiming-zhu.github.io/OSNativeAgent-trajectories/#showcase/home_repair/112).
- `catalog.js` reads `data/tasks.json`. The task index contains only public benchmark metadata and short English labels.
- `demo/index.html`, `app.js`, `observations.js` and `style.css` implement the full comparison. The viewer uses a relative base URL for GitHub Pages project paths. Old root links starting with `#scene=` redirect to the viewer.
- `data/export-manifest.json` binds the November captures to their source data and 759 original images. `manifest.json` also records the presentation files. `data/showcase.json` links the four README previews to the recorded steps.

## Verify and package

With the sibling code checkout present, verify the bilingual index. Rebuild it with `python3 scripts/build-tasks.py` only when its source changes. The script checks the suite version, hash and task counts. Update the static result tables whenever the result JSON changes.

```sh
python3 scripts/build-tasks.py --check
python3 scripts/update-manifest.py
python3 scripts/package-release.py
```

To create local archives, use `python3 scripts/package-release.py --output ../release-review` with a new output directory. The Pages archive contains assets at its root. The source archive contains the paper code and documentation. The script reopens both archives, compares all files, and writes `SHA256SUMS`. It makes no remote changes.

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

Regenerate the share image and the refund preview with `node scripts/render-share.cjs`. Run `node scripts/render-showcase.cjs` for the four README panels, then synchronize the panels and `refund-decision.png` with `docs/assets/` in the code checkout. Refresh the manifest and run the checks again.

## Credits and scope

Figures 1–3 come from pages 2, 4 and 6 of the [preprint](paper.pdf). The flight illustration is a diagram. The archived phone images come from the recorded Android runs. [OpenMobile-2](https://os-copilot.github.io/OpenMobile2-Home/) inspired the separation between guided examples and the full trajectory viewer.

The site code uses the [MIT license](LICENSE). The paper, research app content and third-party materials retain their respective terms. See [the code repository](https://github.com/FreedomIntelligence/OSNativeAgent/tree/paper-release#license) for the separate app and runtime terms. The bundled [DM Sans](https://fontsource.org/fonts/dm-sans) and [Source Serif 4](https://fontsource.org/fonts/source-serif-4) web fonts come from Fontsource variable packages 5.3.1 and 5.3.2. Their OFL files and the existing Trajectory Sans subset provenance are in [fonts](fonts/).
