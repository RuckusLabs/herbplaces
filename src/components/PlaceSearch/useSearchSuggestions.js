import { useEffect, useId, useRef, useState } from 'react';

// The input keeps focus while the user moves through the list with arrow keys.
export default function useSearchSuggestions({ value, options = [], onChange, onSelect, onSubmit }) {
  const field = useRef(null);
  const id = useId();
  const [expanded, setExpanded] = useState(false);
  const [selected, setSelected] = useState('');
  const open = !!onSelect && expanded && !!value.trim();
  const current = options.findIndex(item => item.path === selected);
  const activeId = open && current >= 0 ? id + '-' + current : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  const close = () => { setExpanded(false); setSelected(''); };
  const choose = option => {
    close();
    field.current?.blur();
    onSelect(option);
  };
  const keyDown = event => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
      return;
    }
    if (!options.length || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    setExpanded(true);
    const next = event.key === 'ArrowDown' ? current + 1 : current <= 0 ? options.length - 1 : current - 1;
    setSelected(options[next % options.length].path);
  };
  const submit = event => {
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (activeId) return choose(options[current]);
    close();
    field.current?.blur();
    onSubmit(event);
  };
  const expand = () => setExpanded(true);
  const change = event => { onChange(event.target.value); setSelected(''); expand(); };

  return {
    formProps: {
      onSubmit: submit,
      onBlur: event => { if (!event.currentTarget.contains(event.relatedTarget)) close(); },
    },
    inputProps: onSelect ? {
      ref: field, role: 'combobox', autoComplete: 'off', enterKeyHint: 'search',
      'aria-autocomplete': 'list', 'aria-expanded': open, 'aria-controls': open ? id : undefined,
      'aria-activedescendant': activeId, value, onKeyDown: keyDown, onFocus: expand, onClick: expand, onChange: change,
    } : { value, onChange: event => onChange(event.target.value) },
    panel: open ? { id, options, current, choose } : null,
    close,
  };
}
