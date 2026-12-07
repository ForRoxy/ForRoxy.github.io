'use strict';
(() => {
  const root = document.querySelector('.comparison');
  const protocol = root.querySelector('#table-setting'), split = root.querySelector('#table-split');
  const panels = Array.from(root.querySelectorAll('.comparison-panel'));
  const update = () => {
    for (const panel of panels) {
      panel.hidden = panel.dataset.setting !== protocol.value || panel.dataset.split !== split.value;
      if (!panel.hidden) root.querySelector('#table-status').textContent = panel.querySelector('caption').textContent;
    }
  };
  protocol.addEventListener('change', update);
  split.addEventListener('change', update);
  update();
  root.querySelector('.table-controls').hidden = false;
})();
