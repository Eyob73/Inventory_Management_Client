import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../services/auth';
import { UserService } from '../../services/user.service';
import { AuthStore } from '../../store/auth.store';
import { ProfileComponent } from './profile';

describe('ProfileComponent', () => {
  let component: ProfileComponent;
  let fixture: ComponentFixture<ProfileComponent>;
  let authServiceMock: { changePassword: ReturnType<typeof vi.fn>; refresh: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    authServiceMock = {
      changePassword: vi.fn().mockReturnValue(of({ message: 'Password updated successfully.' })),
      refresh: vi.fn().mockReturnValue(of({})),
    };

    await TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideNoopAnimations(),
        provideTransloco({
          config: {
            availableLangs: ['en', 'am', 'om'],
            defaultLang: 'en',
          },
        }),
        {
          provide: AuthStore,
          useValue: {
            user: signal({ id: 'u1', email: 'user@example.com', roles: ['Admin'], firstName: 'Test', lastName: 'User' }),
            userRole: signal('Admin'),
            updateUser: vi.fn(),
          },
        },
        {
          provide: UserService,
          useValue: {
            updateUser: vi.fn().mockReturnValue(of({})),
          },
        },
        {
          provide: AuthService,
          useValue: authServiceMock,
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ProfileComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it.each(['123456', 'abcdef', 'abc123', 'ABCDEF', 'abc12345'])(
    'allows changing password to 6+ character alphanumeric password "%s"',
    (newPassword) => {
      component.currentPassword = 'oldpass';
      component.newPassword = newPassword;
      component.confirmPassword = newPassword;

      component.changePassword();

      expect(component.passwordError()).toBeNull();
      expect(authServiceMock.changePassword).toHaveBeenCalledWith('oldpass', newPassword);
    }
  );

  it.each(['12345', 'abc12'])(
    'rejects changing password to "%s" shorter than 6 characters',
    (newPassword) => {
      component.currentPassword = 'oldpass';
      component.newPassword = newPassword;
      component.confirmPassword = newPassword;

      component.changePassword();

      expect(component.passwordError()).toBe('profile.errNewPassMin6');
      expect(authServiceMock.changePassword).not.toHaveBeenCalled();
    }
  );

  it.each(['Password123!', 'abc@123', 'abc 123'])(
    'rejects non-alphanumeric new password "%s"',
    (newPassword) => {
      component.currentPassword = 'oldpass';
      component.newPassword = newPassword;
      component.confirmPassword = newPassword;

      component.changePassword();

      expect(component.passwordError()).toBe('profile.errNewPassAlphanumeric');
      expect(authServiceMock.changePassword).not.toHaveBeenCalled();
    }
  );
});
