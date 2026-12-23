/**
 * @jest-environment jsdom
 */
import { implicitSubmit } from '../implicitSubmit';

/** A form from markup, with a spy on its submit event; returns its first input. */
function form(html: string) {
  document.body.innerHTML = `<form>${html}</form>`;
  const f = document.querySelector('form')!;
  const submitted = jest.fn((e: Event) => e.preventDefault());
  f.addEventListener('submit', submitted);
  return { field: f.querySelector('input')!, submitted, f };
}

afterEach(() => { document.body.innerHTML = ''; });

describe('implicitSubmit: Enter submits a form as a browser does', () => {
  it('submits a form whose only field is this one, with no button', () => {
    const { field, submitted } = form('<input type="text" placeholder="Add an item">');
    expect(implicitSubmit(field)).toBe(true);
    expect(submitted).toHaveBeenCalledTimes(1);
  });

  it('presses the default button when there is one, even with several fields', () => {
    const { field, submitted, f } = form('<input name="a"><input name="b"><button type="button">Other</button><button>Save</button>');
    const save = f.querySelectorAll('button')[1]!;
    const clicked = jest.fn();
    save.addEventListener('click', clicked);
    expect(implicitSubmit(field)).toBe(true);
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(submitted).toHaveBeenCalledTimes(1);
  });

  it('does nothing with several text fields and no submit button', () => {
    const { field, submitted } = form('<input name="a"><input name="b" type="email">');
    expect(implicitSubmit(field)).toBe(false);
    expect(submitted).not.toHaveBeenCalled();
  });

  it('does nothing when the default button is disabled', () => {
    const { field, submitted } = form('<input><button disabled>Add</button>');
    expect(implicitSubmit(field)).toBe(false);
    expect(submitted).not.toHaveBeenCalled();
  });

  it('does nothing outside a form, or from a field that is not for text', () => {
    document.body.innerHTML = '<input>';
    expect(implicitSubmit(document.querySelector('input')!)).toBe(false);
    const { field, submitted } = form('<input type="checkbox">');
    expect(implicitSubmit(field)).toBe(false);
    expect(submitted).not.toHaveBeenCalled();
  });
});
