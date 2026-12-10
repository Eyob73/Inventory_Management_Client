import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UserService } from '../../../services/user.service';
import { AddUserComponent } from './add-user';

describe('AddUserComponent', () => {
  let component: AddUserComponent;
  let fixture: ComponentFixture<AddUserComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddUserComponent],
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
          provide: UserService,
          useValue: {
            createUser: vi.fn().mockReturnValue(of({})),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddUserComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each(['123456', 'abcdef', 'abc123', 'ABCDEF', 'Password123!'])(
    'accepts password "%s" with at least 6 characters',
    (password) => {
      component.addForm.patchValue({
        firstName: 'Abebe',
        email: 'abebe@example.com',
        password,
        confirmPassword: password,
        role: 'User',
      });

      expect(component.addForm.get('password')?.valid).toBe(true);
      expect(component.addForm.valid).toBe(true);
    }
  );

  it.each(['12345', 'abc12'])(
    'rejects password "%s" shorter than 6 characters',
    (password) => {
      component.addForm.patchValue({
        firstName: 'Abebe',
        email: 'abebe@example.com',
        password,
        confirmPassword: password,
        role: 'User',
      });

      expect(component.addForm.get('password')?.hasError('minlength')).toBe(true);
      expect(component.addForm.valid).toBe(false);
    }
  );
});

