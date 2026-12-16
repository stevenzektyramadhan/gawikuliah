import { useState } from 'react';
import { EyeIcon, EyeOffIcon } from './Icons.jsx';

export function PasswordInput({
  id,
  value,
  onChange,
  onBlur,
  placeholder = '',
  autoComplete = 'current-password',
  hasError = false,
  required = false,
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password-input-wrap">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        className={`form-input password-input-field${hasError ? ' form-input-error' : ''}`}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        placeholder={placeholder}
        required={required}
      />
      <button
        type="button"
        className="password-toggle-btn"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? 'Sembunyikan password' : 'Tampilkan password'}
      >
        {visible ? <EyeOffIcon size={18} /> : <EyeIcon size={18} />}
      </button>
    </div>
  );
}

export default PasswordInput;
