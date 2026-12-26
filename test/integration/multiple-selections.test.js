const { isDeepStrictEqual } = require("node:util");
const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Autoflow multiple selections", () => {
  // Processing fixtures use a real grammar; None deliberately disables this package.
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-text");
  });

  let editor;

  beforeEach(async (t) => {
    for (const method of ["openExternal", "openPath", "showItemInFolder", "openApplication"]) {
      t.mock.method(lumine.shell, method, async () => {});
    }
    t.mock.method(lumine.application, "openWindow", async () => {});
    globalThis.attachToDOM(lumine.workspace.getElement());
    await lumine.packages.activatePackage("autoflow");
    lumine.config.set("editor.preferredLineLength", 10);
    editor = await lumine.workspace.open();
  });

  function dispatch() {
    lumine.commands.dispatch(editor.getElement(), "autoflow:reflow-selection");
  }

  it("requires an editable document target instead of forwarding from another surface", () => {
    const workspace = lumine.workspace.getElement();
    editor.setText("alpha beta gamma delta");
    lumine.commands.dispatch(workspace, "autoflow:reflow-selection");
    assert.equal(editor.getText(), "alpha beta gamma delta");
    assert.equal(lumine.commands.canDispatch(workspace, "autoflow:reflow-selection"), false);
    assert.ok(
      lumine.keymaps.findKeyBindings({
        target: editor.getElement(),
        command: "autoflow:reflow-selection",
      }).length > 0,
    );
    const mini = lumine.workspace.buildTextEditor({ mini: true });
    workspace.appendChild(mini.getElement());
    assert.equal(
      lumine.commands.canDispatch(mini.getElement(), "autoflow:reflow-selection"),
      false,
    );
    mini.destroy();
    editor.setReadOnly(true);
    assert.equal(
      lumine.commands.canDispatch(editor.getElement(), "autoflow:reflow-selection"),
      false,
    );
    assert.deepEqual(
      lumine.keymaps.findKeyBindings({
        target: editor.getElement(),
        command: "autoflow:reflow-selection",
      }),
      [],
    );
  });

  it("reflows every selected range as one undoable operation", (t) => {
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
    const measure = t.mock.method(editor.getBuffer(), "getTextLengthInRange");
    const read = editor.getTextInRange.bind(editor);
    t.mock.method(editor, "getTextInRange", (range) => {
      assert.ok(measure.mock.calls.some((call) => isDeepStrictEqual(call.arguments, [range])));
      return read(range);
    });
    dispatch();
    assert.equal(editor.getText(), "alpha beta\ngamma\ndelta\n\none two\nthree four");
    editor.undo();
    assert.equal(editor.getText(), original);
  });

  it("reflows the paragraph at every empty selection", () => {
    editor.setText("alpha beta gamma delta\n\none two three four");
    editor.setSelectedBufferRanges([
      [
        [0, 3],
        [0, 3],
      ],
      [
        [2, 3],
        [2, 3],
      ],
    ]);
    dispatch();
    assert.equal(editor.getText(), "alpha beta\ngamma\ndelta\n\none two\nthree four");
  });

  it("reflows a shared paragraph once", (t) => {
    const main = lumine.packages.getActivePackage("autoflow").mainModule;
    t.mock.method(main, "reflow");
    editor.setText("alpha beta gamma delta");
    editor.setSelectedBufferRanges([
      [
        [0, 2],
        [0, 2],
      ],
      [
        [0, 13],
        [0, 13],
      ],
    ]);
    dispatch();
    assert.equal(editor.getText(), "alpha beta\ngamma\ndelta");
    assert.equal(main.reflow.mock.callCount(), 1);
  });

  it("leaves a read-only editor unchanged", () => {
    const original = "alpha beta gamma delta";
    editor.setText(original);
    editor.selectAll();
    editor.setReadOnly(true);
    dispatch();
    assert.equal(editor.getText(), original);
  });
});
