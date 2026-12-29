import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
);
const lessonIds = [
  "tabular",
  "relational",
  "anomaly",
  "forecast",
  "transaction",
  "tabular-language-predictor",
  "engine",
];
const button = (page, name) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
const open = async (page, path = "") => {
  await page.goto("/" + path);
  await page.waitForLoadState("networkidle");
};
const noOverflow = async (page) =>
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
const expectDiagram = async (page, lesson) => {
  await expect(button(page, "NVIDIA diagram")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(button(page, "Walkthrough")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  const image = page.locator("figure .open img");
  await expect(image).toHaveAttribute("src", "/api/figures/" + lesson);
  await expect(image).toBeVisible();
  await expect(page.locator(".canvas")).toBeHidden();
};
const showWalkthrough = async (page) => {
  await button(page, "Walkthrough").click();
  await expect(button(page, "Walkthrough")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(button(page, "NVIDIA diagram")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.locator(".canvas")).toBeVisible();
  await expect(page.locator("figure .open img")).toBeHidden();
};
test.beforeEach(async ({ page }) => {
  page.on("pageerror", (error) => {
    throw error;
  });
});

test("all eight steps work across the seven lessons without sending predictions", async ({
  page,
}) => {
  test.setTimeout(32000);
  const remote = [];
  const sources = new Set();
  page.on("request", (item) => {
    if (item.method() === "POST" || !item.url().startsWith("http://127.0.0.1:"))
      remote.push(item.url());
  });
  await open(page);
  await expect(page.locator("nav button")).toHaveCount(5);
  await expect(page.locator(".stop")).toHaveCount(7);
  await expect(page.locator(".goal")).toContainText(
    "Teach developers to build",
  );
  await button(page, /Start the journey/).click();
  const order = [
    "Tabular",
    "Relational",
    "Anomaly",
    "Forecast",
    "Transaction",
    "Tabular Language Predictor",
    "Engine",
  ];
  for (const [i, name] of order.entries()) {
    await expect(
      button(page, "Lesson " + (i + 1) + " · " + name),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator(".explanation")).toContainText(
      "Step 1 of 8 · Decision",
    );
    await expect(page.locator(".flow-block")).toHaveCount(3);
    await expect(page.locator("select, input")).toHaveCount(0);
    await expect(
      page.locator(".references a[href*='docs.nvidia.com']"),
    ).toHaveCount(1);
    await expect(page.locator(".references a[href*='github.com']")).toHaveCount(
      [4, 5].includes(i) ? 1 : 2,
    );
    await page.locator(".comparison button:first-of-type").click();
    await expect(page.locator(".explanation")).toContainText("Comparison");
    await button(page, "Lesson overview").click();
    for (const phase of [
      "Input",
      "Model choice",
      "Algorithm",
      "Expected output",
      "Evidence",
    ]) {
      await page.locator(".walkthrough .go").click();
      await expect(page.locator(".explanation .panel-heading")).toContainText(
        phase,
      );
      if (phase === "Algorithm") {
        await expectDiagram(page, lessonIds[i]);
        const image = page.locator("figure .open img");
        await expect
          .poll(() => image.evaluate((el) => el.naturalWidth))
          .toBeGreaterThan(0);
        await expect(page.locator("figure figcaption a")).toHaveAttribute(
          "href",
          /^https:\/\/docs\.nvidia\.com\/sdgm\/.+#.+/,
        );
        await button(page, "Enlarge NVIDIA diagram").click();
        await expect(page.getByRole("dialog")).toBeVisible();
        await button(page, "Zoom in").click();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toBeHidden();
        await showWalkthrough(page);
        await expect(page.locator(".canvas svg[role=img]")).toBeVisible();
        await button(page, /Step 5 · Output/).click();
        await button(page, "← Back").click();
        await expectDiagram(page, lessonIds[i]);
      }
    }
    if (i === 3)
      await expect(page.locator(".observation")).toContainText("3.73");
    if (i === 2)
      await expect(page.locator(".explanation")).toContainText("does not mark");
    if ([4, 6].includes(i))
      await expect(page.locator(".explanation")).toContainText(
        "proposed training experiment",
      );
    await page.locator(".walkthrough .go").click();
    const links = await page.locator(".source-list a").all();
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      await expect(link).toHaveAttribute(
        "href",
        /^https:\/\/github\.com\/NVIDIA\/[^/]+\/blob\/[0-9a-f]{40}\/.*#L[0-9]+-L[0-9]+$/,
      );
      sources.add(await link.getAttribute("href"));
    }
    await page.locator(".walkthrough .go").click();
    await expect(page.locator(".explanation")).toContainText(
      "Step 8 of 8 · Bring your own data",
    );
    await expect(button(page, "Use Microsoft example")).toBeVisible();
    await expect(page.locator(".workspace input[type=file]")).toHaveCount(1);
    await page.locator(".walkthrough .go").click();
  }
  expect(sources.size).toBeGreaterThan(7);
  await expect(page.locator("#learning-journey")).toBeVisible();
  expect(remote).toEqual([]);
});

test("seeing the XGBoost score and choosing an inspection reveals only the held-out outcome", async ({
  page,
}) => {
  let reveals = 0;
  page.on("request", (r) => {
    if (r.url().includes("/api/outcome")) reveals++;
  });
  await open(page, "#integration-map/tabular/1");
  await expect(page.locator(".observation")).toContainText("38.99");
  await page.locator(".flow-block").first().click();
  await expect(page.locator(".observation")).toContainText("169.31");
  await page.locator(".flow-block").last().click();
  await expect(page.locator(".observation")).toContainText("0.815");
  await expect(page.locator(".observation")).toContainText("Not run");
  expect(reveals).toBe(0);
  await expect(page.getByText(/Component 2 failed/)).toHaveCount(0);
  await button(page, "Inspect now").click();
  await expect(page.locator(".observation")).toContainText(
    "Component 2 failed",
  );
  await expect(page.locator(".explanation")).toContainText("exactly 24 hours");
  expect(reveals).toBe(1);
  await button(page, /Find the code/).click();
  await button(page, /Bring your own data/).click();
  await button(page, /Next lesson/).click();
  await expect(page.locator(".observation")).toContainText("Error 2");
  await expect(page.locator(".observation")).toContainText("Error 3");
  await expect(page.getByText(/Component 2 failed/)).toHaveCount(0);
});

test("opening source records respects the history boundary, including the last partial day", async ({
  page,
}) => {
  await open(page, "#integration-map/relational/1");
  await button(page, /See the records/).click();
  await button(page, /See the underlying records/).click();
  await expect(page.locator("h2").first()).toContainText("Machine 1");
  await expect(page.locator(".types")).toContainText("259,300");
  await expect(page.locator(".browse")).toContainText("Error 3");
  await button(page, /Readings/).click();
  await button(page, "Last page").click();
  await expect(page.locator(".browse")).toContainText("2015-04-19 06:00");
  await expect(page.locator(".browse")).not.toContainText("2015-04-19 07:00");
  await button(page, "Daily averages").click();
  await button(page, "Last page").click();
  await expect(page.locator(".browse")).toContainText("174.05");
  await button(page, /Return to the map/).click();
  await expect(page.locator(".explanation")).toContainText(
    "Which records can we use?",
  );
  await expect(page.locator(".intro")).toContainText("Relational");
});

test("explore all five tables and switch the lesson machine only on request", async ({
  page,
}) => {
  await open(page, "#datasets");
  await expect(page.locator(".types strong")).toHaveText([
    "100",
    "876,100",
    "3,919",
    "3,286",
    "761",
  ]);
  await button(page, /Readings/).click();
  await button(page, "Full precision").click();
  await expect(page.locator(".browse")).toContainText("176.217853015625");
  await button(page, "Last page").click();
  await expect(page.locator(".browse")).toContainText("2016-01-01 06:00");
  for (const table of [/Errors/, /Replacements/, /Failures/]) {
    await button(page, table).click();
    await page.getByLabel("Code filter").selectOption("2");
    await expect(page.locator(".browse tbody tr")).toHaveCount(10);
  }
  await page.getByLabel("Filter machine").selectOption("2");
  await button(page, "Integration Map").click();
  await expect(page.locator(".guideLabel")).toContainText("Machine 1");
  await button(page, "Datasets").click();
  await button(page, "Machine 2").click();
  await button(page, /Use this machine/).click();
  await expect(page.locator(".guideLabel")).toContainText("Machine 2");
  await page.locator(".algorithmShortcut").click();
  await expectDiagram(page, "tabular");
  await showWalkthrough(page);
  await expect(page.locator(".canvas")).toContainText("Machine 2");
  await button(page, /Step 5 · Output/).click();
  await button(page, "Keep monitoring").click();
  await expect(page.locator(".observation")).toContainText(
    "No recorded failure",
  );
  await button(page, /Find the code/).click();
  await button(page, /Bring your own data/).click();
  await button(page, /Next lesson/).click();
  await expect(page.locator(".guideLabel")).toContainText("Machine 2");
});

test("developer links, offline experiment and data service boundaries", async ({
  page,
  request,
}) => {
  await open(page, "#developer-resources");
  await expect(page.locator(".resources tbody tr")).toHaveCount(7);
  await expect(page.locator(".resources a[href$='SKILL.md']")).toHaveCount(5);
  await button(page, "Model cards & GPUs").click();
  await expect(page).toHaveURL(/#model-cards$/);
  await expect(
    page.getByRole("heading", { name: "Model cards and GPU sizing" }),
  ).toBeVisible();
  await expect(page.locator(".hardware-table tbody tr")).toHaveCount(7);
  await expect(page.locator(".notes dt").first()).toContainText(
    "Start with Kumo Transaction",
  );
  await page.locator(".notes summary").click();
  await expect(page.locator(".notes details")).toContainText(
    "cannot load the original checkpoints",
  );
  await expect(
    page.getByRole("link", { name: /Original notebooks/ }),
  ).toHaveAttribute(
    "href",
    "https://github.com/NVIDIA-AI-Blueprints/transaction-foundation-model",
  );
  await expect(
    page.getByRole("heading", { name: /RTX PRO 6000 for training/ }),
  ).toBeVisible();
  await button(page, "Developer resources").click();
  await button(page, /Open the comparison/).click();
  await expect(button(page, "Run Kumo Tabular")).toBeDisabled();
  await page.locator("summary").click();
  await expect(page.locator("details")).toContainText("24 of 28");
  const url = "http://127.0.0.1:4397";
  const predict = (machine, origin = url) =>
    request.post("/api/predict", { headers: { origin }, data: { machine } });
  expect((await predict(1, "https://example.org")).status()).toBe(403);
  expect((await predict("1")).status()).toBe(400);
  expect((await predict(1)).status()).toBe(503);
  for (const id of [0, 101, -1, 2.1, "a"]) {
    expect((await request.get("/api/hourly/" + id)).status()).toBe(400);
    expect((await request.get("/api/outcome?machine=" + id)).status()).toBe(
      400,
    );
  }
});

test("private endpoint rejection leaves the offline score intact", async ({
  page,
}) => {
  await page.goto(
    "http://127.0.0.1:4398/#integration-map/tabular/1/comparison",
  );
  await button(page, "Run Kumo Tabular").click();
  await expect(page.getByRole("alert")).toContainText(
    "Configure an HTTPS endpoint",
  );
  await expect(page.locator(".observation")).toContainText("0.815");
  await expect(page.locator(".observation")).toContainText("Unavailable");
});

test("a delayed response cannot relabel the next machine", async ({ page }) => {
  let resolve;
  const finish = new Promise((r) => {
    resolve = r;
  });
  await page.route("**/api/predict", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ machine: 1 });
    await finish;
    await route.fulfill({
      json: {
        score: 0.392,
        machine: 1,
        cutoff: "2015-04-19T06:00:00",
        request: "test-only",
      },
    });
  });
  await page.goto(
    "http://127.0.0.1:4398/#integration-map/tabular/1/comparison",
  );
  await button(page, "Run Kumo Tabular").click();
  await button(page, "Datasets").click();
  await button(page, "Machine 2").click();
  await button(page, /Use this machine/).click();
  await page.locator(".comparison button:first-of-type").click();
  resolve();
  await expect(button(page, "Run Kumo Tabular")).toBeEnabled();
  await expect(page.locator(".observation")).not.toContainText("0.392");
  await button(page, "Datasets").click();
  await button(page, "Machine 1").click();
  await button(page, /Use this machine/).click();
  await page.locator(".comparison button:first-of-type").click();
  await expect(page.locator(".observation")).toContainText("0.392");
});

test("small screens retain side-by-side teaching, with no page overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 810 });
  await open(page);
  await noOverflow(page);
  await page.locator(".stop").nth(5).click();
  await expect(page.locator(".intro")).toContainText(
    "Tabular Language Predictor",
  );
  for (const width of [320, 375, 616, 768, 1024]) {
    await page.setViewportSize({ width, height: 810 });
    await noOverflow(page);
    const left = await page.locator(".diagram-panel").boundingBox();
    const right = await page.locator(".explanation").boundingBox();
    expect(left.y).toBe(right.y);
    expect(left.x + left.width).toBeLessThanOrEqual(right.x + 0.5);
  }
  await page.setViewportSize({ width: 375, height: 810 });
  await page.locator(".miniUnit").nth(1).click();
  await expect(page.locator(".explanation .panel-heading")).toContainText(
    "Model choice",
  );
  await button(page, "Datasets").click();
  await button(page, "Machine 1").click();
  await noOverflow(page);
  await button(page, "Developer resources").click();
  await noOverflow(page);
  await button(page, "Model cards & GPUs").click();
  await expect(page.locator(".hardware-table tbody tr")).toHaveCount(7);
  await noOverflow(page);
});

test("the case history service only delivers information already available", async ({
  request,
}) => {
  const past = await (await request.get("/api/history")).json();
  expect(past.samples).toBeUndefined();
  expect(past.days).toHaveLength(100);
  expect(past.days[0]).toHaveLength(109);
  expect(past.days[0].at(-1)[0]).toBe(174.05);
  expect(Math.max(...past.events.map((row) => row[0]))).toBe(2598);
  const readings = await (await request.get("/api/hourly/1?history=1")).text();
  expect(readings.trim().split("\n")).toHaveLength(2593);
  expect(+readings.trim().split("\n").at(-1).split(",").at(-1)).toBeCloseTo(
    37.44,
    2,
  );
  const all = await (await request.get("/api/hourly/1")).text();
  expect(all.trim().split("\n")).toHaveLength(8761);
});

test("Transaction switches between both NVIDIA figures and the lesson stays in sync", async ({
  page,
}) => {
  await open(page, "#integration-map/transaction/1/algorithm");
  await expectDiagram(page, "transaction");
  await showWalkthrough(page);
  await expect(page.locator(".canvas")).toContainText("336 h later");
  await expect(page.locator(".takeaway")).toContainText("Error 2 and Error 3");
  await button(page, "Next scene").click();
  await button(page, "NVIDIA diagram").click();
  await expectDiagram(page, "transaction");
  const image = page.locator("figure .open img");
  await button(page, "Two-tier architecture").click();
  await expect(image).toHaveAttribute("src", "/api/figures/transaction-detail");
  await expect(page.locator(".lesson-copy")).toContainText("one event");
  await button(page, "Overview").click();
  await expect(image).toHaveAttribute("src", "/api/figures/transaction");
  await showWalkthrough(page);
  await expect(page.locator(".counter")).toHaveText("Scene 2 of 8");
  await expect(page.locator(".canvas")).toContainText("Code set token");
});

test("each animation chapter explains the machine without a prediction or a future record", async ({
  page,
}) => {
  test.setTimeout(45000);
  const unsafe = [];
  const allowed = new Set([
    "/api/hourly/1?history=1",
    ...lessonIds.map((id) => "/api/figures/" + id),
  ]);
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (
      request.method() !== "GET" ||
      (url.pathname.startsWith("/api/") &&
        !allowed.has(url.pathname + url.search))
    )
      unsafe.push(url.pathname);
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "#integration-map/tabular/1/algorithm");
  const chapters = page.locator(".chapters button");
  const canvas = page.locator(".canvas svg[role=img]");
  for (const [index, count] of [7, 6, 6, 7, 8, 6, 7].entries()) {
    if (index) await page.locator(".lesson-rail button").nth(index).click();
    await expect(
      page.locator(".lesson-rail button").nth(index),
    ).toHaveAttribute("aria-pressed", "true");
    await expectDiagram(page, lessonIds[index]);
    await showWalkthrough(page);
    await expect(chapters).toHaveCount(count);
    await expect(chapters.first().locator(".chapter-name")).toBeVisible();
    const titles = new Set();
    for (let i = 0; i < count; i++) {
      await chapters.nth(i).click();
      await expect(canvas).toBeVisible();
      await expect(chapters.nth(i)).toHaveAttribute("aria-current", "step");
      await expect(page.locator(".lesson-copy h2")).toHaveText(
        await chapters.nth(i).getAttribute("title"),
      );
      titles.add(await page.locator(".lesson-copy h2").innerText());
      await expect(page.locator(".lesson-copy .source")).toHaveAttribute(
        "href",
        /^https:\/\/docs\.nvidia\.com\/sdgm\/.+#.+/,
      );
      expect(
        await canvas.evaluate(
          (svg) => svg.getAnimations({ subtree: true }).length,
        ),
      ).toBe(0);
      await expect(page.locator(".lesson-copy details")).toHaveJSProperty(
        "open",
        false,
      );
      await expect(page.locator(".lesson-copy details p")).toBeHidden();
      await page.locator(".lesson-copy summary").click();
      await expect(page.locator(".lesson-copy details p")).toBeVisible();
      await expect(page.locator(".inside")).not.toContainText(
        /undefined|NaN|Component 2 failed/,
      );
      await noOverflow(page);
    }
    expect(titles.size).toBe(count);
    await expect(button(page, "Next scene")).toBeDisabled();
  }
  expect(unsafe).toEqual([]);
});

test("the version stays at the top right and navigation starts below the title", async ({
  page,
}) => {
  await open(page);
  for (const width of [320, 375, 615, 768, 1040, 1440]) {
    await page.setViewportSize({ width, height: 880 });
    const badge = page.locator("header .app-version");
    await expect(badge).toHaveText("v" + version);
    const [title, theme, release, firstTab] = await Promise.all(
      [".logo", ".theme", ".app-version", "nav button:first-child"].map(
        (selector) => page.locator(selector).boundingBox(),
      ),
    );
    expect(release.x).toBeGreaterThanOrEqual(theme.x + theme.width);
    expect(theme.x).toBeGreaterThanOrEqual(title.x + title.width);
    expect(release.y).toBeLessThan(title.y + title.height);
    expect(width - release.x - release.width).toBeLessThan(38);
    expect(firstTab.y).toBeGreaterThanOrEqual(title.y + title.height);
    expect(Math.abs(firstTab.x - title.x)).toBeLessThan(3);
    await noOverflow(page);
  }
});

test("the dark canvas is the default and the lab remembers an explicit theme choice", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light" });
  await open(page, "#integration-map/tabular/1/algorithm");
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
  await expectDiagram(page, "tabular");
  await expect(page.locator("figure .open")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await showWalkthrough(page);
  await expect(page.locator(".canvas .svelte-flow")).toHaveCSS(
    "color-scheme",
    "dark",
  );
  await button(page, "Switch to light theme").click();
  await expect(page.locator(".canvas .svelte-flow")).toHaveCSS(
    "color-scheme",
    "light",
  );
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "light");
  await button(page, "Switch to dark theme").click();
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("color-scheme", "dark");
});

test("zoom and pan preserve the selected scene and the next scene fits again", async ({
  page,
}) => {
  await open(page, "#integration-map/relational/1/algorithm");
  await showWalkthrough(page);
  const art = page.locator(".canvas svg[role=img]");
  const fit = button(page, "Fit scene");
  await art.scrollIntoViewIfNeeded();
  const original = await art.boundingBox();
  await button(page, "Zoom in on scene").click();
  await expect(fit).toHaveText("150%");
  await expect(page.locator(".svelte-flow__pane")).toHaveClass(/draggable/);
  const enlarged = await art.boundingBox();
  expect(enlarged.width).toBeCloseTo(original.width * 1.5, 0);
  // The browser may scroll to reach the controls on a short screen.
  const x = enlarged.x + enlarged.width / 2;
  const y = enlarged.y + enlarged.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 45, y + 10, { steps: 5 });
  await page.mouse.up();
  await expect(fit).toHaveText("150%");
  await expect
    .poll(async () => (await art.boundingBox()).x)
    .toBeGreaterThan(enlarged.x + 30);
  await fit.click();
  await expect(fit).toHaveText("100%");
  await button(page, "Zoom in on scene").click();
  await button(page, "Next scene").click();
  await expect(fit).toHaveText("100%");
  await expect(page.locator(".counter")).toHaveText("Scene 2 of 6");
  expect((await art.boundingBox()).width).toBeCloseTo(original.width, 0);
});

test("play, pause, resume and replay keep the diagram and notes in sync", async ({
  page,
}) => {
  await page.clock.install();
  await open(page, "#integration-map/relational/2/algorithm");
  await expectDiagram(page, "relational");
  await showWalkthrough(page);
  await expect(page.locator(".takeaway")).toContainText(
    "Machine 2 had no warnings",
  );
  await button(page, "Play all").click();
  const canvas = page.locator(".canvas");
  expect(
    await canvas.evaluate((el) => el.getAnimations({ subtree: true }).length),
  ).toBeGreaterThan(0);
  await button(page, "Pause").click();
  await page.clock.fastForward(30000);
  await expect(page.locator(".counter")).toHaveText("Scene 1 of 6");
  await button(page, "Resume").click();
  await page.clock.fastForward(30000);
  await expect(page.locator(".counter")).toHaveText("Scene 2 of 6");
  await page.locator(".lesson-copy summary").click();
  await expect(button(page, "Play")).toBeVisible();
  await button(page, "Replay this scene").click();
  await expect(page.locator(".counter")).toHaveText("Scene 2 of 6");
  await button(page, "Previous scene").click();
  await expect(page.locator(".lesson-copy details")).toHaveJSProperty(
    "open",
    false,
  );
  await expect(button(page, "Previous scene")).toBeDisabled();
  await page.locator(".lesson-rail button").nth(6).click();
  await expectDiagram(page, "engine");
  await showWalkthrough(page);
  await expect(page.locator(".counter")).toHaveText("Scene 1 of 7");
  await expect(canvas).toContainText("Machine 2");
});

test("anomaly loads only that machine's past and recovers from a missing trace", async ({
  page,
}) => {
  const url = "**/api/hourly/11?history=1";
  await page.route(url, (route) => route.abort(), { times: 1 });
  await open(page, "#integration-map/anomaly/11/algorithm");
  await expectDiagram(page, "anomaly");
  await showWalkthrough(page);
  await expect(page.getByRole("alert")).toContainText("Machine 11");
  await button(page, "Try again").click();
  await expect(page.locator(".canvas")).toContainText("Machine 11");
  await button(page, "Lesson 5 · Transaction").click();
  await expectDiagram(page, "transaction");
  await showWalkthrough(page);
  await expect(page.locator(".takeaway")).toContainText(
    "Error 2, Error 3, and Error 4",
  );
  await expect(page.locator(".canvas")).toContainText("Error 4");
});
test("each public example validates, and no model runs on file selection", async ({
  page,
}) => {
  test.setTimeout(35000);
  const actions = [];
  page.on("request", (r) => {
    if (r.method() === "POST") actions.push(r.postDataJSON().action);
  });
  for (const id of lessonIds) {
    await open(page, "#integration-map/" + id + "/1/adapt");
    await button(page, "Use Microsoft example").click();
    await expect(page.locator(".summary")).toContainText("File checked");
    await button(page, "Clear file").click();
    await expect(page.locator(".summary")).toHaveCount(0);
  }
  expect(actions).toEqual(Array(7).fill("validate"));
});
test("uploading a real file checks labels and requires separate hosted consent", async ({
  page,
  request,
}) => {
  await page.goto("http://127.0.0.1:4398/#integration-map/tabular/1/adapt");
  const upload = async (text) =>
    page.locator("input[type=file]").setInputFiles({
      name: "records.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(text),
    });
  await upload("volts,target\n2,yes\n3,no\n");
  await expect(page.getByRole("alert")).toContainText("blank");
  await button(page, "Clear file").click();
  await upload("volts,target\n2,yes\n3,no\n4,\n");
  await expect(page.locator(".summary")).toContainText("2 labeled rows");
  await button(page, "Hosted").click();
  await expect(button(page, "Run Kumo Tabular")).toBeDisabled();
  await page.getByRole("checkbox").check();
  await button(page, "Run Kumo Tabular").click();
  await expect(page.getByRole("alert")).toContainText("HTTPS endpoint");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  const origin = "http://127.0.0.1:4398";
  const post = (header) =>
    request.post(origin + "/api/data/tabular", {
      headers: { origin: header },
      data: { action: "run", text: "", engine: "hosted" },
    });
  expect((await post(origin)).status()).toBe(403);
  expect((await post("https://example.org")).status()).toBe(403);
});
test("narrow screens support NVIDIA diagrams, walkthroughs and file checks", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, "#integration-map/tabular-language-predictor/1/algorithm");
  for (const width of [320, 375, 616, 768, 1024]) {
    await page.setViewportSize({ width, height: 850 });
    await expectDiagram(page, "tabular-language-predictor");
    await expect(page.locator(".lesson-copy")).toContainText("soft tokens");
    await noOverflow(page);
    await showWalkthrough(page);
    await expect(page.locator(".lesson-copy")).toContainText("soft tokens");
    await noOverflow(page);
    await button(page, "NVIDIA diagram").click();
  }
  await page.setViewportSize({ width: 320, height: 850 });
  await button(page, /All steps/).click();
  await button(page, /How would I use my own data/).click();
  await button(page, "Use Microsoft example").click();
  await expect(page.locator(".summary")).toContainText("File checked");
  await noOverflow(page);
});
test("a user-approved hosted run never replaces an uploaded file with example evidence", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4398/#integration-map/tabular/1/adapt");
  const input = "temperature,pressure,target\n75,101,no\n90,87,yes\n77,98,\n";
  await page.locator("input[type=file]").setInputFiles({
    name: "equipment.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(input),
  });
  await expect(page.locator(".summary")).toContainText("2 features");
  await button(page, "Hosted").click();
  await page.route("**/api/data/tabular", async (route) => {
    const body = route.request().postDataJSON();
    expect(body).toMatchObject({
      action: "run",
      text: input,
      engine: "hosted",
      authorizeHosted: true,
    });
    await route.fulfill({
      json: {
        summary: { positiveClass: "yes" },
        engine: "hosted",
        score: 0.6,
        request: "fixture",
        model: "kumo-tabular",
      },
    });
  });
  await page.getByRole("checkbox").check();
  await button(page, "Run Kumo Tabular").click();
  await expect(page.locator(".workspace .result")).toContainText(
    "Score for “yes”",
  );
  await expect(button(page, /Check against Machine/)).toHaveCount(0);
  const download = page.waitForEvent("download");
  await button(page, /Download result/).click();
  expect((await download).suggestedFilename()).toBe("tabular-fixture.json");
  await button(page, "Clear file").click();
  await expect(page.locator(".result")).toHaveCount(0);
});

if (process.env.KUMO_RUN_LOCAL_MODELS === "1") {
  for (const kind of [
    "tabular",
    "relational",
    "forecast",
    "anomaly",
    "tabular-language-predictor",
  ]) {
    test("live local model and public data · " + kind, async ({ page }) => {
      test.setTimeout(510000);
      await open(page, "#integration-map/" + kind + "/1/adapt");
      await button(page, "Use Microsoft example").click();
      await expect(page.locator(".summary")).toContainText("File checked");
      await page.locator(".workspace .go").click();
      const output = page.locator(".workspace .result");
      await page
        .locator(".workspace .result,.workspace [role=alert]")
        .first()
        .waitFor({ timeout: 495000 });
      await expect(output).toContainText("Local");
      if (kind === "anomaly" || kind === "forecast")
        await expect(output.locator("tbody tr")).toHaveCount(
          kind === "anomaly" ? 100 : 24,
        );
      if (kind !== "anomaly") {
        await button(page, /Check against Machine/).click();
        await expect(output).toContainText(
          kind === "forecast" ? "Mean absolute error" : "A component failed",
        );
      }
    });
  }
}
