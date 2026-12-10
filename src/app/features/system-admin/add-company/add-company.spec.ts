import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { provideTransloco } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SystemService } from '../../../services/system';
import { AddCompanyComponent } from './add-company';

describe('AddCompanyComponent', () => {
  let component: AddCompanyComponent;
  let fixture: ComponentFixture<AddCompanyComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddCompanyComponent],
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
          provide: SystemService,
          useValue: {
            createTenant: vi.fn().mockReturnValue(of({})),
          },
        },
        {
          provide: MatSnackBar,
          useValue: {
            open: vi.fn(),
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(AddCompanyComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it.each(['123456', 'abcdef', 'abc123', 'ABCDEF', 'abc12345'])(
    'accepts 6+ character alphanumeric admin password "%s"',
    (password) => {
      component.form.patchValue({
        name: 'Acme',
        code: 'ACME',
        adminFirstName: 'Admin',
        adminLastName: 'User',
        adminEmail: 'admin@acme.com',
        adminPassword: password,
        confirmPassword: password,
      });

      expect(component.form.get('adminPassword')?.valid).toBe(true);
      expect(component.form.valid).toBe(true);
    }
  );

  it.each(['12345', 'abc12'])(
    'rejects admin password "%s" shorter than 6 characters',
    (password) => {
      component.form.patchValue({
        name: 'Acme',
        code: 'ACME',
        adminFirstName: 'Admin',
        adminLastName: 'User',
        adminEmail: 'admin@acme.com',
        adminPassword: password,
        confirmPassword: password,
      });

      expect(component.form.get('adminPassword')?.hasError('minlength')).toBe(true);
      expect(component.form.valid).toBe(false);
    }
  );

  it.each(['Password123!', 'abc@123', 'abc 123'])(
    'rejects non-alphanumeric admin password "%s"',
    (password) => {
      component.form.patchValue({
        name: 'Acme',
        code: 'ACME',
        adminFirstName: 'Admin',
        adminLastName: 'User',
        adminEmail: 'admin@acme.com',
        adminPassword: password,
        confirmPassword: password,
      });

      expect(component.form.get('adminPassword')?.hasError('pattern')).toBe(true);
      expect(component.form.valid).toBe(false);
    }
  );
});
