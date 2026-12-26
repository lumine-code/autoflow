const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");

describe("autoflow with no grammar", () => {
  let editor, main;
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-text");
    main = (await lumine.packages.activatePackage(path.join(__dirname, "../.."))).mainModule;
    editor = await lumine.workspace.open();
    editor.setText("one two three four five six seven eight nine ten");
    editor.selectAll();
  });
  afterEach(() => editor?.destroy());

  it("declines paragraph analysis and reflow until a grammar is selected", async (t) => {
    const grammar = lumine.grammars.grammarForScopeName("text.plain");
    editor.setGrammar(lumine.grammars.nullGrammar);
    t.mock.method(main, "reflowRanges");
    await main.reflowSelection(editor);
    assert.equal(main.reflowRanges.mock.callCount(), 0);
    assert.equal(
      lumine.commands.canDispatch(editor.getElement(), "autoflow:reflow-selection"),
      false,
    );
    editor.setGrammar(grammar);
    await main.reflowSelection(editor);
    assert.ok(main.reflowRanges.mock.callCount() > 0);
  });
});
