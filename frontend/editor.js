import { basicSetup } from 'codemirror';
import { indentWithTab } from '@codemirror/commands';
import { javascript } from '@codemirror/lang-javascript';
import { indentUnit } from '@codemirror/language';
import { EditorState } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView, keymap } from '@codemirror/view';

export function createEditor(parent, doc, onChange) {
  return new EditorView({
    parent, doc,
    extensions: [
      basicSetup,
      javascript(),
      oneDark,
      indentUnit.of('  '),
      EditorState.tabSize.of(2),
      keymap.of([indentWithTab]),
      EditorView.domEventObservers({
        keydown(event, view) {
          if (event.key === 'Escape') view.setTabFocusMode(2000);
        },
      }),
      EditorView.cspNonce.of(document.querySelector('script[src="/app.js"]').nonce),
      EditorView.contentAttributes.of({
        'aria-labelledby': 'code-label',
        'aria-describedby': 'code-help',
        spellcheck: 'false',
        autocapitalize: 'off',
        autocorrect: 'off',
      }),
      EditorState.changeFilter.of(transaction => transaction.newDoc.length <= 50000),
      EditorView.updateListener.of(update => {
        if (update.docChanged) onChange(update.state.doc.toString());
      }),
    ],
  });
}
