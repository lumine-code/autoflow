const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const { Range } = require("lumine");
describe("Autoflow asynchronous owner", () => {
  // Processing fixtures use a real grammar; None deliberately disables this package.
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-text");
  });

  let main, editor, release;
  beforeEach(async (t) => {
    main = (await lumine.packages.activatePackage("autoflow")).mainModule;
    lumine.config.set("editor.preferredLineLength", 10);
    editor = await lumine.workspace.open();
    editor.setText("one two three four five six seven eight");
    editor.getBuffer().getLanguageMode().asynchronousSyntax = true;
    const pendingResult = new Promise((resolve) => {
      release = resolve;
    });
    t.mock.method(editor, "getParagraphRangesForBufferRows", () => pendingResult);
  });
  afterEach(() => {
    release?.([]);
    editor.destroy();
  });

  it("reflows the captured ranges after a direction-only selection change", async (t) => {
    editor.setText("alpha beta gamma delta\n\none two three four");
    const selected = new Range([2, 0], [2, 18]);
    editor.setSelectedBufferRanges([new Range([0, 3], [0, 3]), selected]);
    const readSelections = t.mock.method(editor, "getSelectedBufferRanges");
    const pending = main.reflowSelection(editor);

    editor.getLastSelection().setBufferRange(selected, { reversed: true });
    release([new Range([0, 0], [0, 22])]);

    await pending;
    assert.equal(editor.getText(), "alpha beta\ngamma\ndelta\n\none two\nthree four");
    assert.equal(readSelections.mock.callCount(), 1);
  });

  it("discards paragraph ranges when a cursor moves while the request is pending", async () => {
    const original = editor.getText();
    const pending = main.reflowSelection(editor);
    editor.setCursorBufferPosition([0, 6]);
    release([new Range([0, 0], [0, original.length])]);

    await pending;
    assert.equal(editor.getText(), original);
  });

  for (const reactivate of [false, true])
    it(`does not reflow after deactivation (reactivation ${reactivate})`, async () => {
      const original = editor.getText();
      const pending = main.reflowSelection(editor);
      await lumine.packages.deactivatePackage("autoflow");
      if (reactivate) await lumine.packages.activatePackage("autoflow");
      release([new Range([0, 0], [0, original.length])]);
      await pending;
      assert.equal(editor.getText(), original);
      assert.equal(
        editor.getParagraphRangesForBufferRows.mock.calls.at(0).arguments[1].signal.aborted,
        true,
      );
      assert.equal(main.pendingReflows.size, 0);
    });
});
