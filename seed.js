'use strict';
// Two simulated agents with made-up tasks.
function seed(store) {
  store.add('agent-alpha', 'Update the demo README', 'Proposes adding a usage section to the example project.');
  store.add('agent-beta', 'Delete old sample files', 'Proposes removing three fake sample files from the example folder.');
  store.add('agent-alpha', 'Rename a test helper', 'Proposes renaming a helper in the example tests.');
}
module.exports = { seed };
