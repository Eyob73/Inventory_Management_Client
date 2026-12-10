import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router, ActivatedRoute, RouterModule } from '@angular/router';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslocoDirective, TranslocoService } from '@jsverse/transloco';
import { AuthService } from '../../../services/auth';
import {
  createGroupPasswordMatchValidator,
  createPasswordValidators,
  isPasswordAlphanumeric,
  isPasswordLengthValid,
} from '../../../utils/password-validators';

const groupPasswordMatchValidator = createGroupPasswordMatchValidator(
  'password',
  'confirmPassword',
  'passwordMismatch'
);

export function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  return groupPasswordMatchValidator(control);
}

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    TranslocoDirective,
    RouterModule
  ],
  templateUrl: './reset-password.html',
  styleUrls: ['../login/login.scss']
})
export class ResetPasswordComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private transloco = inject(TranslocoService);
  private route = inject(ActivatedRoute);

  form: FormGroup;
  submitting = false;
  successMessage = '';
  errorMessage = '';
  hidePassword = true;
  hideConfirmPassword = true;

  token = '';
  email = '';

  constructor() {
    this.form = this.fb.group({
      password: ['', createPasswordValidators()],
      confirmPassword: ['', Validators.required]
    }, { validators: passwordMatchValidator });
  }

  ngOnInit(): void {
    this.route.queryParams.subscribe(params => {
      this.token = params['token'];
      this.email = params['email'];
      
      if (!this.token || !this.email) {
        this.errorMessage = this.transloco.translate('resetPassword.invalidLink') || 'This password reset link is invalid or has expired.';
      }
    });
  }

  get passwordControl() { return this.form.get('password')!; }
  get confirmPasswordControl() { return this.form.get('confirmPassword')!; }
  get hasMinLength(): boolean { return isPasswordLengthValid(this.passwordControl.value); }
  get isAlphanumeric(): boolean { return isPasswordAlphanumeric(this.passwordControl.value); }

  private translateWithFallback(key: string, fallback: string): string {
    const translated = this.transloco.translate(key);
    return translated && translated !== key ? translated : fallback;
  }

  passwordErrorText(): string {
    if (this.passwordControl.hasError('required')) {
      return this.translateWithFallback('loginFull.errPassReq', 'Password is required');
    }
    if (this.passwordControl.hasError('minlength')) {
      return this.translateWithFallback(
        'resetPassword.min6CharsError',
        'Password must be at least 6 characters'
      );
    }
    if (this.passwordControl.hasError('pattern')) {
      return this.translateWithFallback(
        'resetPassword.alphanumericError',
        'Password can only contain letters and numbers'
      );
    }
    return '';
  }

  confirmPasswordErrorText(): string {
    if (this.confirmPasswordControl.hasError('required')) {
      return this.translateWithFallback(
        'resetPassword.confirmRequired',
        'Please confirm your password'
      );
    }
    if (this.form.hasError('passwordMismatch')) {
      return this.translateWithFallback(
        'resetPassword.passwordsMismatch',
        'Passwords do not match'
      );
    }
    return '';
  }

  submit(): void {
    this.successMessage = '';
    this.errorMessage = '';

    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    if (!this.token || !this.email) {
      this.errorMessage = 'This password reset link is invalid or has expired.';
      return;
    }

    this.submitting = true;
    
    const payload = {
      token: this.token,
      email: this.email,
      newPassword: this.form.value.password
    };
    
    this.authService.resetPassword(payload).subscribe({
      next: (res) => {
        this.submitting = false;
        this.successMessage = res.message;
        this.form.reset();
      },
      error: (err) => {
        this.submitting = false;
        this.errorMessage = err.error?.message || 'This password reset link is invalid or has expired.';
      }
    });
  }
}
