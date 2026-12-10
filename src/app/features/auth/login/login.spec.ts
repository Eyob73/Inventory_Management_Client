import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { describe, beforeEach, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../store/auth.store';
import { LoginComponent } from './login';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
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
          provide: AuthStore,
          useValue: {
            isLoading: signal(false),
            error: signal<string | null>(null),
            clearError: vi.fn(),
            login: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each(['123456', 'abcdef', 'abc123', 'ABCDEF', 'Password123!'])(
    'accepts password "%s" with at least 6 characters',
    (password) => {
      component.emailControl.setValue('user@example.com');
      component.passwordControl.setValue(password);

      expect(component.passwordControl.valid).toBe(true);
      expect(component.form.valid).toBe(true);
    }
  );

  it.each(['12345', 'abc12'])(
    'rejects password "%s" shorter than 6 characters',
    (password) => {
      component.emailControl.setValue('user@example.com');
      component.passwordControl.setValue(password);

      expect(component.passwordControl.hasError('minlength')).toBe(true);
      expect(component.form.valid).toBe(false);
    }
  );
});
