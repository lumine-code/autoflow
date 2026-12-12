const { Range } = require("lumine");
describe("Autoflow asynchronous owner", () => {
  // Processing fixtures use a real grammar; None deliberately disables this package.
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-text");
  });

  let main, editor, release;
  beforeEach(async () => {
    main = (await lumine.packages.activatePackage("autoflow")).mainModule;
    lumine.config.set("editor.preferredLineLength", 10);
    editor = await lumine.workspace.open();
    editor.setText("one two three four five six seven eight");
    editor.getBuffer().getLanguageMode().asynchronousSyntax = true;
    spyOn(editor, "getParagraphRangesForBufferRows").and.returnValue(
      new Promise((resolve) => {
        release = resolve;
      }),
    );
  });
  afterEach(() => {
    release?.([]);
    editor.destroy();
  });

  it("reflows the captured ranges after a direction-only selection change", async () => {
    editor.setText("alpha beta gamma delta\n\none two three four");
    const selected = new Range([2, 0], [2, 18]);
    editor.setSelectedBufferRanges([new Range([0, 3], [0, 3]), selected]);
    const readSelections = spyOn(editor, "getSelectedBufferRanges").and.callThrough();
    const pending = main.reflowSelection(editor);

    editor.getLastSelection().setBufferRange(selected, { reversed: true });
    release([new Range([0, 0], [0, 22])]);

    await pending;
    expect(editor.getText()).toBe("alpha beta\ngamma\ndelta\n\none two\nthree four");
    expect(readSelections.calls.count()).toBe(1);
  });

  it("discards paragraph ranges when a cursor moves while the request is pending", async () => {
    const original = editor.getText();
    const pending = main.reflowSelection(editor);
    editor.setCursorBufferPosition([0, 6]);
    release([new Range([0, 0], [0, original.length])]);

    await pending;
    expect(editor.getText()).toBe(original);
  });

  for (const reactivate of [false, true])
    it(`does not reflow after deactivation (reactivation ${reactivate})`, async () => {
      const original = editor.getText();
      const pending = main.reflowSelection(editor);
      await lumine.packages.deactivatePackage("autoflow");
      if (reactivate) await lumine.packages.activatePackage("autoflow");
      release([new Range([0, 0], [0, original.length])]);
      await pending;
      expect(editor.getText()).toBe(original);
      expect(editor.getParagraphRangesForBufferRows.calls.first().args[1].signal.aborted).toBe(
        true,
      );
      expect(main.pendingReflows.size).toBe(0);
    });
});
