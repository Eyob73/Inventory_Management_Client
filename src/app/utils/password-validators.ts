import { AbstractControl, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';

/**
 * Minimum password length matching the backend ASP.NET Identity policy.
 * Any letters, digits, or other characters are allowed without complexity rules.
 */
export const PASSWORD_MIN_LENGTH = 6;

/**
 * Creates the standard password validators used across authentication and account forms.
 */
export function createPasswordValidators(): ValidatorFn[] {
  return [Validators.required, Validators.minLength(PASSWORD_MIN_LENGTH)];
}

/**
 * Checks whether a password meets the minimum required length.
 */
export function isPasswordLengthValid(password: string | null | undefined): boolean {
  return (password?.length ?? 0) >= PASSWORD_MIN_LENGTH;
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

