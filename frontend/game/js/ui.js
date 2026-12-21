// ui.js - the HTML interaction prompt ("Look: ...  -  press E") and date formatting.
// Everything else (text boxes, photos, scrolls, TVs, project boards, the notebook computer)
// is drawn in-world on the canvas. Prompt text comes from data files, so it is set with
// textContent (never innerHTML).

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2022-08" -> "Aug 2022"
export function formatDate(d) {
  const m = /^(\d{4})-(\d{2})/.exec(d || '');
  return m ? `${MONTHS[+m[2] - 1] || ''} ${m[1]}`.trim() : d || '';
}

export function createUI() {
  const prompt = document.getElementById('prompt');
  return {
    showPrompt(text) {
      if (prompt.textContent !== text) prompt.textContent = text;
      prompt.hidden = false;
    },
    hidePrompt() { prompt.hidden = true; },
  };
}
