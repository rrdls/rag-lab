import * as Select from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { useId } from 'react';

export function SelectField({ label, value, disabled, options, placeholder, onChange }: {
  label: string;
  value: string;
  disabled: boolean;
  options: [string, string][];
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return <div className="select-field">
    <label htmlFor={id}>{label}</label>
    <Select.Root value={value} disabled={disabled} onValueChange={onChange}>
      <Select.Trigger id={id} className="field-control select-trigger">
        <Select.Value placeholder={placeholder}/>
        <Select.Icon asChild><ChevronDown size={16} aria-hidden/></Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="select-menu" position="popper" sideOffset={5}>
          <Select.Viewport>
            {options.map(([option, text]) => <Select.Item key={option} value={option} className="select-item">
              <Select.ItemText>{text}</Select.ItemText>
              <Select.ItemIndicator><Check size={16} aria-hidden/></Select.ItemIndicator>
            </Select.Item>)}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  </div>;
}
