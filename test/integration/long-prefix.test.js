const { describe, beforeEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("Autoflow oversized first words with prefixes", () => {
  // Processing fixtures use a real grammar; None deliberately disables this package.
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-text");
  });

  let editor;
  beforeEach(async () => {
    await lumine.packages.activatePackage("autoflow");
    lumine.config.set("editor.preferredLineLength", 8);
    editor = await lumine.workspace.open();
  });
  for (const [input, expected] of [
    ["// extraordinary word", "// extraordinary\n// word"],
    ["- extraordinary word", "- extraordinary\n  word"],
    ["/* one two", "/* one\n   two"],
  ]) {
    it(`does not insert an empty prefix line for ${input}`, () => {
      editor.setText(input);
      editor.selectAll();
      lumine.packages.getActivePackage("autoflow").mainModule.reflowSelection(editor);
      assert.equal(editor.getText(), expected);
      editor.undo();
      assert.equal(editor.getText(), input);
    });
  }
});
