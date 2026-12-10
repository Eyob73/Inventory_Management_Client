import { FormControl, FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import {
  PASSWORD_MIN_LENGTH,
  createControlPasswordMatchValidator,
  createGroupPasswordMatchValidator,
  createLoginPasswordValidators,
  createPasswordValidators,
  isPasswordAlphanumeric,
  isPasswordLengthValid,
} from './password-validators';

describe('password-validators', () => {
  it('sets minimum password length to 6', () => {
    expect(PASSWORD_MIN_LENGTH).toBe(6);
  });

  it.each(['123456', 'abcdef', 'ABCDEF', 'abc123', 'abc12345'])(
    'accepts valid 6+ char alphanumeric password "%s" for creation/reset',
    (password) => {
      const control = new FormControl(password, createPasswordValidators());
      expect(control.valid).toBe(true);
      expect(isPasswordLengthValid(password)).toBe(true);
      expect(isPasswordAlphanumeric(password)).toBe(true);
    }
  );

  it.each(['', '12345', 'abc12', 'a'])(
    'rejects short or empty password "%s"',
    (password) => {
      const control = new FormControl(password, createPasswordValidators());
      expect(control.valid).toBe(false);
      expect(isPasswordLengthValid(password)).toBe(false);
    }
  );

  it.each(['Password123!', 'abc@123', 'abc 123', 'pass_12'])(
    'rejects non-alphanumeric password "%s" for creation/reset',
    (password) => {
      const control = new FormControl(password, createPasswordValidators());
      expect(control.hasError('pattern')).toBe(true);
      expect(control.valid).toBe(false);
      expect(isPasswordAlphanumeric(password)).toBe(false);
    }
  );

  it.each(['123456', 'abcdef', 'abc123', 'Password123!'])(
    'accepts 6+ char password "%s" for login',
    (password) => {
      const control = new FormControl(password, createLoginPasswordValidators());
      expect(control.valid).toBe(true);
    }
  );

  it.each(['', '12345', 'abc12'])(
    'rejects short or empty login password "%s"',
    (password) => {
      const control = new FormControl(password, createLoginPasswordValidators());
      expect(control.valid).toBe(false);
    }
  );

  it('validates matching passwords in a FormGroup', () => {
    const group = new FormGroup(
      {
        password: new FormControl('123456'),
        confirmPassword: new FormControl('12345'),
      },
      { validators: createGroupPasswordMatchValidator('password', 'confirmPassword', 'passwordMismatch') }
    );

    expect(group.hasError('passwordMismatch')).toBe(true);

    group.get('confirmPassword')!.setValue('123456');
    expect(group.hasError('passwordMismatch')).toBe(false);
  });

  it('validates matching sibling control password', () => {
    const group = new FormGroup({
      password: new FormControl('abcdef'),
      confirmPassword: new FormControl('abc123', createControlPasswordMatchValidator('password')),
    });

    group.get('confirmPassword')!.updateValueAndValidity();
    expect(group.get('confirmPassword')!.hasError('mismatch')).toBe(true);

    group.get('confirmPassword')!.setValue('abcdef');
    expect(group.get('confirmPassword')!.hasError('mismatch')).toBe(false);
  });
});
