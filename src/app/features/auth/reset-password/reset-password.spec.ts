import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../services/auth';
import { ResetPasswordComponent } from './reset-password';

describe('ResetPasswordComponent', () => {
  let component: ResetPasswordComponent;
  let fixture: ComponentFixture<ResetPasswordComponent>;
  let authServiceMock: { resetPassword: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authServiceMock = {
      resetPassword: vi.fn().mockReturnValue(of({ message: 'Password reset successfully.' })),
    };

    await TestBed.configureTestingModule({
      imports: [ResetPasswordComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        provideTransloco({
          config: {
            availableLangs: ['en', 'am', 'om'],
            defaultLang: 'en',
          },
        }),
        {
          provide: ActivatedRoute,
          useValue: {
            queryParams: of({ token: 'reset-token', email: 'user@example.com' }),
          },
        },
        {
          provide: AuthService,
          useValue: authServiceMock,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ResetPasswordComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each(['123456', 'abcdef', 'ABCDEF', 'abc123', 'abc12345'])(
    'accepts 6+ character alphanumeric password "%s"',
    (password) => {
      component.passwordControl.setValue(password);
      component.confirmPasswordControl.setValue(password);

      expect(component.passwordControl.valid).toBe(true);
      expect(component.hasMinLength).toBe(true);
      expect(component.isAlphanumeric).toBe(true);
      expect(component.form.valid).toBe(true);
    }
  );

  it.each(['12345', 'abc12'])(
    'rejects password "%s" shorter than 6 characters',
    (password) => {
      component.passwordControl.setValue(password);
      component.confirmPasswordControl.setValue(password);

      expect(component.passwordControl.hasError('minlength')).toBe(true);
      expect(component.hasMinLength).toBe(false);
      expect(component.passwordErrorText()).toBe('Password must be at least 6 characters');
      expect(component.form.valid).toBe(false);
    }
  );

  it.each(['Password123!', 'abc@123', 'abc 123'])(
    'rejects non-alphanumeric password "%s"',
    (password) => {
      component.passwordControl.setValue(password);
      component.confirmPasswordControl.setValue(password);

      expect(component.passwordControl.hasError('pattern')).toBe(true);
      expect(component.isAlphanumeric).toBe(false);
      expect(component.passwordErrorText()).toBe('Password can only contain letters and numbers');
      expect(component.form.valid).toBe(false);
    }
  );

  it('submits valid 6-character alphanumeric password', () => {
    component.passwordControl.setValue('abc123');
    component.confirmPasswordControl.setValue('abc123');

    component.submit();

    expect(authServiceMock.resetPassword).toHaveBeenCalledWith({
      token: 'reset-token',
      email: 'user@example.com',
      newPassword: 'abc123',
    });
  });
});
