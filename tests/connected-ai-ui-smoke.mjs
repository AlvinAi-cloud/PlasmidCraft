import { syntheticTestRecord } from "./fixtures/synthetic-plasmid.mjs";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { serializeProject } from "../viewer/project.mjs";
import { optimizeProtein } from "../viewer/codon-optimization.mjs";
import { fixturePage, chromium, testOutput } from "./ui-browser.mjs";
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLASMIDCRAFT_CHROME
    ? { executablePath: process.env.PLASMIDCRAFT_CHROME }
    : {}),
});
const page = await fixturePage(browser, {
    viewport: { width: 1440, height: 1000 },
  }),
  errors = [];
page.on("pageerror", (e) => errors.push(e.message));
let checks = 0;
await page.addInitScript(() => {
  window.mock = { requests: [], replies: [], hold: false, saved: [] };
  window.__TAURI_INTERNALS__ = {};
  window.__TAURI__ = {
    core: {
      invoke: async (cmd, args) => {
        if (cmd === "take_open_documents") return [];
        if (cmd === "ai_restore_saved")
          return {
            provider: "openai",
            endpoint: "https://api.openai.com/v1",
            model: "synthetic-model",
            remembered: true,
            profileId:sessionStorage.getItem("mockProfile") || "synthetic-account-1",
          };
        if (cmd === "chatgpt_status") return { accounts: [] };
        if (cmd === "ai_request") {
          window.mock.requests.push(args);
          if (window.mock.hold)
            await new Promise((resolve) => {
              window.mock.release = resolve;
            });
          const answer = window.mock.replies.shift() || {
            message: "Done",
            operations: [],
            continue: false,
          };
          const text =
            typeof answer === "string" ? answer : JSON.stringify(answer);
          return {
            status: "completed",
            output: [
              { type: "message", content: [{ type: "output_text", text }] },
            ],
          };
        }
      },
    },
    dialog: {
      open: async () => null,
      save: async () => null,
      confirm: async () => false,
    },
    fs: {
      stat: async () => ({ size: 0 }),
      readFile: async () => new Uint8Array(),
      writeFile: async () => {},
    },
    window: {
      getCurrentWindow: () => ({
        setTitle: async () => {},
        onCloseRequested: async () => () => {},
        close: async () => {},
      }),
    },
    event: {
      listen: async (name, fn) => {
        if (name !== "plasmidcraft-menu") return () => {};
        window.menu = (a) => fn({ payload: a });
        return () => {};
      },
    },
    clipboardManager: {
      writeText: async (text) => {
        window.mock.clipboard = text;
      },
    },
  };
});
const reply = (message, operations = [], next = false) => ({
  message,
  operations,
  continue: next,
});
const op = (tool, args = {}) => ({ tool, arguments: args });
async function queue(replies) {
  await page.evaluate((replies) => {
    window.mock.replies = replies;
  }, replies);
}
async function send(message) {
  await page.locator("#ai-goal").fill(message);
  await page.locator('[data-ai="send"]').click();
}
async function idle() {
  await page.waitForFunction(
    () =>
      !document.querySelector('[data-ai="cancel"]') ||
      document.querySelector('[data-ai="cancel"]').disabled,
  );
}
try {
  // The desktop mock may have checkpointed unsaved result tabs before reloading.
  await page.addLocatorHandler(page.getByRole("heading",{name:"Recover workspace?",exact:true}),async()=>{
    await page.locator('[data-decision="cancel"]').click();
  });
  await page.goto(process.env.PLASMIDCRAFT_URL || "http://127.0.0.1:8765");
  await page.locator("#ai-assistant-button").click();
  await page.waitForSelector('[data-ai="send"]:not([disabled])');
  const name = await page.locator("#document-name").textContent(),
    count = Number(await page.locator("#feature-count").textContent());
  assert.equal(await page.locator("#ai-task").count(), 0);
  assert.equal(await page.locator("#ai-outgoing").count(), 0);
  assert.equal(await page.locator('[data-ai="prepare"]').count(), 0);
  assert.equal(await page.locator("#ai-dna, #ai-history").count(), 0);
  assert.ok((await page.locator('#ai-panel-header').boundingBox()).height <= 52);
  assert.deepEqual(await page.locator('.ai-connected-composer > .wf-actions button').allTextContents(), ['Send', 'Stop', 'Clear conversation']);
  assert.equal(await page.locator('#ai-workspace > .ai-connection-banner').count(), 0);
  assert.equal(await page.locator('#ai-operations #ai-summary-detail').count(), 1);
  assert.equal(await page.locator('#ai-workspace > section').count(), 3);
  for (const heading of await page.locator('.ai-region-heading').all()) {
    assert.equal(await heading.evaluate((el) => getComputedStyle(el).position), 'absolute');
    const bounds = await heading.boundingBox();
    assert.ok(bounds.width <= 1 && bounds.height <= 1);
  }
  checks++;
  await queue([
    reply("Inspecting the template", [op("inspect")], true),
    reply("Created the requested design", [
      op("copy_document", { name: "Connected design" }),
      op("add_feature", {
        name: "AI marker",
        type: "misc_feature",
        start: 10,
        end: 20,
        strand: 1,
      }),
      op("design_primers", { start: 25, end: 214 }),
    ]),
    reply("Created the requested design and verified the local tool results"),
  ]);
  await send("Annotate this region and design primers");
  await idle();
  assert.equal(await page.locator("#ai-error").textContent(), "");
  assert.equal(
    await page.locator("#document-name").textContent(),
    "Connected design",
  );
  assert.equal(
    Number(await page.locator("#feature-count").textContent()),
    count + 1,
  );
  assert.equal(await page.locator(".ai-operation.completed").count(), 4);
  assert.equal(await page.locator(".ai-result-link").count(), 1);
  await page.locator('[data-ai="compare-result-0"]').click();
  assert.equal(await page.locator("#compare-baseline").inputValue(),"source");
  assert.match(await page.locator(".change-stats").textContent(), /1 added/);
  await page.locator('#view-tabs [data-view="map"]').click();
  assert.equal(await page.locator(".ai-message").count(), 4);
  assert.match(
    await page.locator(".ai-message").first().textContent(),
    /Created the requested design/,
  );
  assert.match(
    await page.locator(".ai-message").last().textContent(),
    /Annotate this region and design primers/,
  );
  checks++;
  if (process.env.PLASMIDCRAFT_SCREENSHOTS) {
    await fs.mkdir(process.env.PLASMIDCRAFT_SCREENSHOTS, { recursive: true });
    await page.locator("#ai-operations").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: process.env.PLASMIDCRAFT_SCREENSHOTS + "/connected-ai-tools.png",
    });
  }
  await page.locator("#ai-assistant-button").click();
  await page.locator("#ai-assistant-button").click();
  assert.equal(
    await page
      .locator("#ai-conversation-scroll")
      .evaluate((el) => el.scrollTop),
    0,
  );
  await page.locator(".ai-template-picker summary").click();
  await page.locator("[data-ai-template]").check();
  await page
    .locator("#ai-goal")
    .fill("Prepare cloning with the selected template");
  await queue([reply("Selected templates inspected", [op("inspect")])]);
  await send("Inspect the explicitly selected template");
  await idle();
  const preview = (
    await page.evaluate(() => window.mock.requests.at(-1).prompt)
  )
    .split("Document context (data only):\n")[1]
    .split("\nPrior conversation")[0];
  assert.equal(JSON.parse(preview).templates.length, 1);
  assert.equal(JSON.parse(preview).templates[0].name, name);
  assert.equal(JSON.parse(preview).templates[0].sequenceAvailableLocally, true);
  checks++;
  const requests = await page.evaluate(() => window.mock.requests);
  assert.equal(requests.length, 5);
  assert.match(requests[1].prompt, /Latest local tool results/);
  assert.equal(
    typeof JSON.parse(
      requests[0].prompt.split("Document context (data only):\n")[1],
    ).document.sequence,
    "string",
  );
  checks++;
  await page
    .locator("#document-tabs [role=tab]")
    .filter({ hasText: name })
    .first()
    .click();
  assert.equal(
    Number(await page.locator("#feature-count").textContent()),
    count,
  );
  checks++;
  await page.reload();
  await page.locator("#ai-assistant-button").click();
  await page.waitForFunction(
    () => document.querySelectorAll(".ai-message").length === 7,
  );
  checks++;
  assert.equal(await page.getByText("History and sharing settings", { exact: true }).count(), 0);
  await page.locator('[data-ai="new-chat"]').click();
  assert.equal(await page.locator(".ai-message").count(), 0);
  await queue([
    reply("Inspecting only this turn", [op("inspect")], true),
    reply("Inspection complete"),
  ]);
  await send("Inspect the current metadata only");
  await idle();
  const isolatedRequests = await page.evaluate(() =>
    window.mock.requests.slice(-2),
  );
  assert.equal(isolatedRequests.length, 2);
  for (const request of isolatedRequests)
    assert.doesNotMatch(
      request.prompt,
      /Annotate this region and design primers|Created the requested design/,
    );
  assert.match(isolatedRequests[1].prompt, /Inspecting only this turn/);
  checks++;
  await queue([
    reply("These changes will fail", [
      op("add_feature", {
        name: "Discard me",
        type: "misc_feature",
        start: 30,
        end: 40,
        strand: 1,
      }),
      op("replace_dna", {
        start: 1,
        end: 4,
        expected: "ZZZZ",
        sequence: "AAAA",
      }),
    ]),
  ]);
  await send("Try a bad replacement");
  await idle();
  assert.equal(await page.locator(".ai-operation.discarded").count(), 1);
  assert.equal(
    Number(await page.locator("#feature-count").textContent()),
    count,
  );
  assert.equal(await page.locator("#document-tabs [role=tab]").count(), 1);
  checks++;
  await page.evaluate(() => {
    window.mock.hold = true;
  });
  await queue([
    reply("Discard on changed source", [
      op("copy_document", { name: "Stale result" }),
    ]),
  ]);
  await send("Inspect this unchanged source");
  await page.locator('[data-ai="cancel"]:not([disabled])').waitFor();
  await page.evaluate(() => window.menu("add-feature"));
  await page.locator("#annotation-name").fill("Manual edit while AI waits");
  await page.locator('#modal [data-action="save-annotation"]').click();
  await page.evaluate(() => {
    window.mock.hold = false;
    window.mock.release?.();
  });
  await idle();
  assert.match(
    await page.locator("#ai-error").textContent(),
    /source document changed/,
  );
  assert.equal(
    Number(await page.locator("#feature-count").textContent()),
    count + 1,
  );
  assert.equal(await page.locator("#document-tabs [role=tab]").count(), 1);
  await page.locator("#undo-button").click();
  checks++;
  await page.evaluate(() => {
    window.mock.hold = true;
  });
  await queue([
    reply("Late result", [op("copy_document", { name: "Late design" })]),
  ]);
  await send("Wait, then cancel");
  await page.locator('[data-ai="cancel"]:not([disabled])').waitFor();
  await page.locator('[data-ai="cancel"]').click();
  await page.evaluate(() => {
    window.mock.hold = false;
    window.mock.release?.();
  });
  await page.waitForTimeout(100);
  assert.equal(await page.locator("#document-name").textContent(), name);
  checks++;
  assert.equal(await page.locator('[data-ai="navigate-external"], #ai-response').count(), 0);
  await page.waitForSelector('[data-ai="send"]:not([disabled])');
  await page.locator('[data-ai="new-chat"]').click();
  assert.equal(await page.locator("#ai-operations [role=status]").textContent(), "No operations yet.");
  await page.setViewportSize({ width: 760, height: 600 });
  if (process.env.PLASMIDCRAFT_SCREENSHOTS)
    await page.screenshot({
      path: process.env.PLASMIDCRAFT_SCREENSHOTS + "/connected-ai-compact.png",
    });
  const box = await page.locator(".ai-connected-composer").boundingBox();
  const operations = await page.locator("#ai-operations").boundingBox();
  const history = await page.locator("#ai-history-section").boundingBox();
  assert.ok(box.y + box.height <= operations.y + 1);
  assert.ok(history.y + history.height <= box.y + 1);
  const body = await page.locator("#ai-panel-body").boundingBox();
  const sendBox = await page.locator('[data-ai="send"]').boundingBox();
  assert.ok(
    history.height >= 48 && operations.y + operations.height <= body.y + body.height + 1,
  );
  assert.ok(
    sendBox.y >= box.y && sendBox.y + sendBox.height <= box.y + box.height,
  );
  assert.ok(
    (await page
      .locator("#ai-conversation-scroll")
      .evaluate((el) => el.clientHeight)) >= 20,
  );
  const inputBox = await page.locator("#ai-goal").boundingBox();
  const fieldsBox = await page.locator(".ai-composer-fields").boundingBox();
  assert.ok(
    Math.min(inputBox.y + inputBox.height, fieldsBox.y + fieldsBox.height) -
      Math.max(inputBox.y, fieldsBox.y) >=
      40,
  );
  assert.equal(await page.locator('.ai-section-nav').count(), 0);
  checks++;
  if (process.env.PLASMIDCRAFT_SCREENSHOTS) {
    await fs.mkdir(process.env.PLASMIDCRAFT_SCREENSHOTS, { recursive: true });
    await page.screenshot({
      path: process.env.PLASMIDCRAFT_SCREENSHOTS + "/connected-ai-compact.png",
    });
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({
      path: process.env.PLASMIDCRAFT_SCREENSHOTS + "/connected-ai.png",
    });
  }
  const duplicate = JSON.stringify(
    reply("Executed one copy", [
      op("copy_document", { name: "Duplicate envelope recovered" }),
    ]),
  );
  await queue([duplicate + "\n" + duplicate]);
  await send("Make a named copy now");
  await idle();
  assert.equal(
    await page.locator("#document-name").textContent(),
    "Duplicate envelope recovered",
  );
  assert.equal(await page.locator(".ai-operation.completed").count(), 1);
  assert.doesNotMatch(
    await page.locator(".ai-message").first().textContent(),
    /"operations"/,
  );
  checks++;
  await queue([
    '{"message":"truncated","operations":[',
    reply("Recovered and executed", [
      op("copy_document", { name: "Protocol retry result" }),
    ]),
    reply("Recovered and executed; verified the completed copy"),
  ]);
  await send("Create another copy");
  await idle();
  assert.equal(
    await page.locator("#document-name").textContent(),
    "Protocol retry result",
  );
  assert.match(
    await page.locator(".ai-message").first().textContent(),
    /Recovered and executed/,
  );
  assert.equal(
    await page
      .locator("#ai-conversation-scroll")
      .evaluate((el) => el.scrollTop),
    0,
  );
  checks++;
  const protein =
    "M" +
    "A".repeat(241) +
    "W" +
    "A".repeat(60) +
    "D" +
    "G".repeat(17) +
    "E" +
    "A".repeat(12);
  const codons = { M: "ATG", A: "GCT", W: "TGG", D: "GAT", G: "GGT", E: "GAA" };
  const coding = [...protein].map((a) => codons[a]).join("") + "TAA";
  const fixture = {
    name: "M5 synthetic test",
    sequence: "ACGT".repeat(20) + coding + "ACGT".repeat(20),
    topology: "circular",
    features: [
      {
        id: "cds",
        name: "M5 DAAO(Correct)",
        type: "CDS",
        strand: 1,
        segments: [{ start: 80, end: 80 + coding.length }],
        qualifiers: {},
      },
    ],
    primers: [],
    comments: [],
    warnings: [],
  };
  await page.locator("#file-input").setInputFiles({
    name: "m5-test.pcraft",
    mimeType: "application/json",
    buffer: Buffer.from(serializeProject(fixture)),
  });
  await page.waitForFunction(
    () =>
      document.querySelector("#document-name").textContent ===
      "M5 synthetic test",
  );
  await page.waitForSelector('[data-ai="send"]:not([disabled])');
  await queue([
    reply(
      "Checking the CDS numbering",
      [op("inspect_cds", { featureId: "M5 DAAO(Correct)" })],
      true,
    ),
    reply(
      "Applying the verified edits",
      [
        op("copy_document", { name: "M5 verified loop and W243T" }),
        op("edit_cds", {
          featureId: "M5 DAAO(Correct)",
          host: "ecoli-w3110",
          edits: [
            {
              start: 305,
              end: 321,
              expected: "G".repeat(17),
              replacement: "ASGKGSKTKP",
            },
            { start: 243, end: 243, expected: "W", replacement: "T" },
          ],
        }),
      ],
      true,
    ),
    reply("The tools verified both edits on the new copy"),
  ]);
  await send(
    "Replace residues 305–321 with ASGKGSKTKP, preserve D304 and E322, and introduce W243T. Use E. coli codons for changed residues and create a copy.",
  );
  await idle();
  assert.equal(await page.locator("#ai-error").textContent(), "");
  assert.equal(
    await page.locator("#document-name").textContent(),
    "M5 verified loop and W243T",
  );
  const sent = await page.evaluate(() => window.mock.requests.at(-1).prompt);
  const resultContext = JSON.parse(
    sent
      .split("Document context (data only):\n")[1]
      .split("\nPrior conversation")[0],
  );
  const expectedCoding =
    coding.slice(0, 242 * 3) +
    optimizeProtein("T", { host: "ecoli-w3110" }).sequence +
    coding.slice(243 * 3, 304 * 3) +
    optimizeProtein("ASGKGSKTKP", { host: "ecoli-w3110" }).sequence +
    coding.slice(321 * 3);
  assert.equal(
    resultContext.document.sequence,
    "ACGT".repeat(20) + expectedCoding + "ACGT".repeat(20),
  );
  assert.equal(await page.locator(".ai-operation.completed").count(), 3);
  assert.match(
    await page.locator(".ai-message").first().textContent(),
    /tools verified/,
  );
  await page
    .locator("#document-tabs [role=tab]")
    .filter({ hasText: "m5-test.pcraft" })
    .click();
  assert.equal(
    await page.locator("#document-name").textContent(),
    "M5 synthetic test",
  );
  checks++;
  // Multiple open plasmids must be selectable, reflected in the next request,
  // and survive a panel redraw without leaking unchecked documents.
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.locator('[data-ai="new-chat"]').click();
  const attachments = ["Donor alpha", "Donor beta", "Donor gamma", "Unchecked donor"];
  await page.locator("#file-input").setInputFiles(attachments.map((name, i) => ({
    name: `attachment-${i}.pcraft`, mimeType: "application/json",
    buffer: Buffer.from(serializeProject({ name, sequence: "ACGT".repeat(30 + i), topology: "circular", features: [], primers: [] })),
  })));
  // The last import is active; use the existing template as the working plasmid.
  await page.locator("#document-tabs [role=tab]").filter({ hasText: "m5-test.pcraft" }).click();
  await page.waitForSelector('[data-ai="send"]:not([disabled])');
  await page.locator(".ai-template-picker summary").evaluate((el) => { el.parentElement.open = true; });
  for (const name of attachments.slice(0, 3)) {
    await page.locator("#ai-template-options label").filter({ hasText: name }).locator("input").check();
  }
  // Earlier selected attachments may still be present; explicitly choose only these three.
  for (const label of await page.locator("#ai-template-options label").all()) {
    const text = await label.textContent();
    if (!attachments.slice(0, 3).some((name) => text.includes(name))) await label.locator("input").uncheck();
  }
  assert.equal(await page.locator("#ai-attachment-count").textContent(), "(3 attached)");
  assert.equal(await page.locator('.ai-attachment-chip').count(), 3);
  await page.getByRole('button', { name: 'Remove Donor gamma from this message', exact: true }).click();
  assert.equal(await page.locator('.ai-attachment-chip').count(), 2);
  await page.locator('#ai-template-options label').filter({ hasText: 'Donor gamma' }).locator('input').check();
  await page.locator("#ai-assistant-button").click();
  await page.locator("#ai-assistant-button").click();
  assert.equal(await page.locator("[data-ai-template]:checked").count(), 3);
  await queue([reply("Attached plasmids inspected", [op("inspect")])]);
  await send("Inspect all three attached donors");
  await idle();
  const multiPrompt = await page.evaluate(() => window.mock.requests.at(-1).prompt);
  const multiContext = JSON.parse(multiPrompt.split("Document context (data only):\n")[1].split("\nPrior conversation")[0]);
  assert.deepEqual(multiContext.templates.map((d) => d.name).sort(), attachments.slice(0, 3).sort());
  assert.equal(await page.locator("[data-ai-template]:checked").count(), 0);
  assert.match(await page.locator("#ai-retained-context").textContent(), /3 attached plasmids/);
  const donorId = multiContext.templates.find((d) => d.name === "Donor alpha").id;
  await page.getByRole('button', { name: 'Close Donor alpha', exact: true }).click();
  await queue([reply("Reading the retained donor", [op("read_dna", { source: donorId, start: 1, end: 8 })], true), reply("The retained donor begins ACGTACGT")]);
  await send("Read the first eight bases of the donor already attached");
  await idle();
  const followUps = await page.evaluate(() => window.mock.requests.slice(-2));
  const followContext = JSON.parse(followUps[0].prompt.split("Document context (data only):\n")[1].split("\nPrior conversation")[0]);
  assert.equal(followContext.templates.length, 3);
  assert.ok(followContext.templates.every((d) => d.sequence === undefined));
  assert.match(followUps[1].prompt, /ACGTACGT/);
  const oldConversation = await page.locator("#ai-chat-picker").inputValue();
  await page.locator('[data-ai="chat-rename"]').click();
  await page.locator('#ai-chat-name').fill("Lab discussion");
  await page.locator('#ai-chat-name').press("Enter");
  assert.equal(await page.locator("#ai-chat-picker option:checked").textContent(),"Lab discussion");
  await page.locator('[data-ai="chat-create"]').click();
  assert.equal(await page.locator(".ai-message").count(),0);
  assert.equal(await page.locator("#ai-retained-list button").count(),0);
  const chatCount = await page.locator("#ai-chat-picker option").count();
  await page.locator('[data-ai="chat-create"]').click();
  assert.equal(await page.locator("#ai-chat-picker option").count(),chatCount);
  await page.locator("#ai-chat-picker").selectOption(oldConversation);
  assert.equal(await page.locator("#ai-retained-list button").count(),3);
  await page.locator(".ai-template-picker summary").evaluate(el=> { el.parentElement.open=true; });
  await page.locator("#ai-retained-list button").first().click();
  await page.waitForFunction(()=>document.querySelectorAll("#ai-retained-list button").length===2);
  await page.evaluate(()=>sessionStorage.setItem("mockProfile","independent-B"));
  await page.reload();
  await page.locator("#ai-assistant-button").click();
  await page.waitForSelector('[data-ai="send"]:not([disabled])');
  assert.equal(await page.locator(".ai-message").count(),0);
  assert.equal(await page.locator("#ai-retained-list button").count(),0);
  await send("Second account only");
  await idle();
  const second = await page.evaluate(()=>window.mock.requests.at(-1));
  assert.equal(second.profileId,"independent-B");
  assert.doesNotMatch(second.prompt,/Donor alpha|Inspect all three attached donors/);
  await page.evaluate(()=>sessionStorage.removeItem("mockProfile"));
  await page.reload();
  await page.locator("#ai-assistant-button").click();
  await page.waitForSelector('[data-ai="send"]:not([disabled])');
  assert.equal(await page.locator("#ai-chat-picker").inputValue(),oldConversation);
  assert.equal(await page.locator("#ai-retained-list button").count(),2);
  assert.doesNotMatch(await page.locator("#ai-history-section").textContent(),/Second account only/);
  await page.locator("#file-input").setInputFiles(["A","B","C","D"].map(n=>({
    name:n+".pcraft",mimeType:"application/json",buffer:Buffer.from(serializeProject({...syntheticTestRecord(),name:"New "+n}))
  })));
  await page.waitForFunction(()=>document.querySelector("#document-name").textContent==="New A");
  await page.locator(".ai-template-picker summary").click();
  assert.doesNotMatch(await page.locator("#ai-template-options").textContent(),/retained|changed since/);
  await page.locator(".ai-template-picker summary").click();
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:testOutput("assistant-conversations.png")});
  checks+=5;
  await page.locator('[data-ai="new-chat"]').click();
  assert.equal(await page.locator(".ai-message").count(), 0);
  assert.notEqual(await page.locator("#ai-chat-picker").inputValue(), oldConversation);
  assert.equal(await page.locator("#ai-retained-list button").count(), 0);
  assert.equal(await page.evaluate(()=>localStorage.getItem("plasmidcraft.ai.conversation.v2")),null);
  await queue([reply("New conversation")]);
  await page.locator('#ai-goal').fill('Start fresh');
  await page.locator('#ai-goal').press('Control+Enter');
  await idle();
  const resetPrompt = await page.evaluate(() => window.mock.requests.at(-1).prompt);
  assert.doesNotMatch(resetPrompt, /Donor alpha|Donor beta|Donor gamma|Read the first eight bases/);
  await page.evaluate(() => { window.mock.hold = true; });
  await queue([reply("Late operation", [op("copy_document", { name: "Must not appear after clearing" })])]);
  await send("Hold this request");
  await page.locator('[data-ai="cancel"]:not([disabled])').waitFor();
  await page.locator('[data-ai="new-chat"]').click();
  await page.evaluate(() => { window.mock.hold = false; window.mock.release?.(); });
  await page.waitForTimeout(100);
  assert.equal(await page.locator('.ai-message').count(), 0);
  assert.equal(await page.getByText('Must not appear after clearing', { exact: true }).count(), 0);
  checks++;
  await page.evaluate(()=>window.menu("ai-settings"));
  const remove = page.locator('[data-ai="manage-chats"]');
  await remove.click();
  await page.locator('[data-decision="cancel"]').click();
  assert.ok(await page.locator("#ai-chat-picker option").count()>=2);
  const originalName=await page.locator("#document-name").textContent();
  await remove.click();
  await page.locator('[data-decision="delete"]').click();
  await page.waitForFunction(()=>document.querySelectorAll("#ai-chat-picker option").length===1);
  assert.equal(await page.locator("#document-name").textContent(),originalName);
  await page.evaluate(()=>sessionStorage.setItem("mockProfile","independent-B"));
  await page.reload();
  await page.locator("#ai-assistant-button").click();
  await page.waitForSelector('[data-ai="send"]:not([disabled])');
  assert.equal(await page.locator(".ai-message").count(),0);
  assert.equal(await page.locator("#ai-chat-picker option").count(),1);
  checks+=3;
  if (process.env.PLASMIDCRAFT_SCREENSHOTS) await page.screenshot({ path: process.env.PLASMIDCRAFT_SCREENSHOTS + "/connected-ai-042-attachments.png" });
  assert.deepEqual(errors, []);
  console.log(
    `${checks} connected AI UI checks passed: local tools, multi-round results, automatic new documents, source preservation, persisted history, rollback, cancellation and three ordered work areas.`,
  );
} finally {
  await browser.close();
}
