/**
 * Enter on the on-screen keyboard submits a form, as Enter does on any other
 * keyboard.
 *
 * The on-screen keyboard sends the field a keydown for Enter, which reaches a
 * field's own Enter handler. But a browser submits a form on Enter only for a
 * key the user really pressed, never for one a page sends, so a field whose
 * Enter is a <form onSubmit> (the shopping list's "Add an item", a new list,
 * a new category) only hid the keyboard. This does the browser's part, by the
 * HTML rules for "implicit submission": press the form's default button, or
 * with none, submit the form when this is its only text field.
 */

/** Input types that type text, and so stop Enter submitting when a form has several. */
const TEXT_TYPES = new Set([
  'text', 'search', 'url', 'tel', 'email', 'password',
  'date', 'month', 'week', 'time', 'datetime-local', 'number',
]);

/** The form's first submit button, in the form's own order. */
function defaultButton(form: HTMLFormElement): HTMLButtonElement | HTMLInputElement | null {
  for (const el of Array.from(form.elements)) {
    if (el instanceof HTMLButtonElement && el.type === 'submit') return el;
    if (el instanceof HTMLInputElement && (el.type === 'submit' || el.type === 'image')) return el;
  }
  return null;
}

/** Submit the field's form as Enter would; true when it did. */
export function implicitSubmit(field: HTMLInputElement): boolean {
  const form = field.form;
  if (!form || !TEXT_TYPES.has(field.type)) return false;
  const button = defaultButton(form);
  if (button) {
    // A disabled default button means Enter does nothing, as in a browser.
    if (button.disabled) return false;
    button.click();
    return true;
  }
  const textFields = Array.from(form.elements).filter((el) => el instanceof HTMLInputElement && TEXT_TYPES.has(el.type));
  if (textFields.length > 1) return false;
  form.requestSubmit();
  return true;
}
