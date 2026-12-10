import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/**
 * Minimum password length matching the backend ASP.NET Identity policy.
 */
export const PASSWORD_MIN_LENGTH = 6;

/**
 * Pattern restricting created/reset passwords to ASCII letters and digits only.
 */
export const PASSWORD_ALPHANUMERIC_PATTERN = /^[a-zA-Z0-9]+$/;

/**
 * Creates password validators for Login.
 * Allows any characters with at least 6 characters so existing accounts
 * (e.g. passwords containing symbols) can still sign in.
 */
export function createLoginPasswordValidators(): ValidatorFn[] {
  return [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)];
}

/**
 * Creates password validators for password creation, reset, and change forms.
 * Requires at least 6 characters consisting of letters and/or numbers only.
 */
export function createPasswordValidators(): ValidatorFn[] {
  return [
    Validators.required,
    Validators.minLength(PASSWORD_MIN_LENGTH),
    Validators.pattern(PASSWORD_ALPHANUMERIC_PATTERN),
  ];
}

/**
 * Checks whether a password meets the minimum required length.
 */
export function isPasswordLengthValid(password: string | null | undefined): boolean {
  return (password?.length ?? 0) >= PASSWORD_MIN_LENGTH;
}

/**
 * Checks whether a password contains only letters and/or numbers.
 */
export function isPasswordAlphanumeric(password: string | null | undefined): boolean {
  return !!password && PASSWORD_ALPHANUMERIC_PATTERN.test(password);
}

/**
 * Validates that two password fields in the same FormGroup match.
 */
export function createGroupPasswordMatchValidator(
  passwordKey: string,
  confirmPasswordKey: string,
  errorKey: string
): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const password = control.get(passwordKey);
    const confirmPassword = control.get(confirmPasswordKey);

    if (password && confirmPassword && password.value !== confirmPassword.value) {
      return { [errorKey]: true };
    }
    return null;
  };
}

/**
 * Validates that a confirmation control matches its sibling password control.
 */
export function createControlPasswordMatchValidator(passwordKey = 'password'): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control.parent) return null;
    const password = control.parent.get(passwordKey)?.value;
    return password === control.value ? null : { mismatch: true };
  };
}
