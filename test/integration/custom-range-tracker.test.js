const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Autoflow custom range tracking", () => {
  let main, editor;
  beforeEach(async () => {
    main = (await lumine.packages.activatePackage("autoflow")).mainModule;
    editor = await lumine.workspace.open();
  });
  afterEach(() => editor.destroy());

  it("cancels source reflow after a selection change without rereading ranges on each check", async (t) => {
    const original = "alpha beta gamma delta";
    editor.setText(original);
    editor.selectAll();
    const ranges = editor.getSelectedBufferRanges();
    const readSelections = t.mock.method(editor, "getSelectedBufferRanges");
    const pending = main.reflowSourceRanges(editor, ranges, { wrapColumn: 10, tabLength: 2 });
    editor.setCursorBufferPosition([0, 4]);

    await assert.rejects(pending, { name: "AbortError" });
    assert.equal(editor.getText(), original);
    assert.ok(readSelections.mock.callCount() <= 1);
  });

  it("reflows separate source ranges despite its own intermediate selection changes", async () => {
    const original = "alpha beta gamma delta\n\none two three four";
    editor.setText(original);
    editor.setSelectedBufferRanges([
      [
        [0, 0],
        [0, 22],
      ],
      [
        [2, 0],
        [2, 18],
      ],
    ]);
    const buffer = editor.getBuffer();
    let calls = 0;
    const layer = buffer.addMarkerLayer({
      trackRanges(entries) {
        calls++;
        return entries.map(({ id }) => ({ id, range: buffer.getRange() }));
      },
    });
    layer.markRange(buffer.getRange(), { invalidate: "never" });
    buffer.clearUndoStack();
    await main.reflowSourceRanges(editor, editor.getSelectedBufferRanges(), {
      wrapColumn: 10,
      tabLength: 2,
    });
    assert.equal(editor.getText(), "alpha beta\ngamma\ndelta\n\none two\nthree four");
    assert.equal(calls, 2);
    editor.undo();
    assert.equal(editor.getText(), original);
    assert.equal(buffer.undo(), false);
  });
});
