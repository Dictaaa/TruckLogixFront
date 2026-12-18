import { Component, OnInit, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormControl } from '@angular/forms';
import { Observable } from 'rxjs';
import { map, startWith } from 'rxjs/operators';
import { MatDialog } from '@angular/material/dialog';
import { MatAutocompleteModule } from '@angular/material/autocomplete';

import { ApiService } from '../../../../core/services/api/api.service';
import { ENDPOINTS } from '../../../../core/services/api/endpoints';
import { ToastService } from '../../../../core/services/toast/toast';
import { PayrollFormModal, PayrollModalData } from '../../modals/payroll-form-modal/payroll-form-modal';
import { PayrollEntryRow, PayrollPeriodRow } from '../../models/payroll.types';
import { FilterPanelComponent } from '../../../../core/components/filter-panel/filter-panel';

@Component({
  selector: 'app-payroll',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatAutocompleteModule,
    FilterPanelComponent,
  ],
  templateUrl: './payroll.html',
  styleUrl: './payroll.scss',
})
export class Payroll implements OnInit {
  private api = inject(ApiService);
  private dialog = inject(MatDialog);
  private toast = inject(ToastService);
  private cdr = inject(ChangeDetectorRef);

  drivers: any[] = [];

  // ── Quincena ──────────────────────────────────────────────────────

  year = new Date().getFullYear();
  month = new Date().getMonth() + 1;
  fortnight: 1 | 2 = new Date().getDate() <= 15 ? 1 : 2;

  period: PayrollPeriodRow | null = null;
  entries: PayrollEntryRow[] = [];
  loading = true;

  monthNames = [
    'Enero', 'Febrero', 'Marzo', 'Abril',
    'Mayo', 'Junio', 'Julio', 'Agosto',
    'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
  ];

  // ── Panel de filtros ─────────────────────────────────────────────

  filterOpen = false;
  activeFilterCount = 0;

  filters = this.emptyFilters();

  /**
   * Los filtros aplicados se mantienen separados de los controles
   * del panel. La tabla solo cambia cuando se pulsa Aplicar.
   */
  private appliedFilters = this.emptyFilters();

  private emptyFilters() {
    return {
      conductor: '',
      documento: '',
      afiliado: '',
    };
  }

  // ── Autocompletados ──────────────────────────────────────────────

  conductorFilterCtrl = new FormControl<any>('');
  afiliadoFilterCtrl = new FormControl<any>('');

  filteredConductores$: Observable<any[]> =
    this.conductorFilterCtrl.valueChanges.pipe(
      startWith(''),
      map(value => {
        const q = this.normalize(
          typeof value === 'string' ? value : value?.name
        );

        return this.drivers.filter(d => {
          if (!q) return true;

          return (
            this.normalize(d.name).includes(q) ||
            String(d.document ?? '').toLowerCase().includes(q)
          );
        });
      })
    );

  filteredAfiliados$: Observable<any[]> =
    this.afiliadoFilterCtrl.valueChanges.pipe(
      startWith(''),
      map(value => {
        const q = this.normalize(
          typeof value === 'string' ? value : value?.name
        );

        return this.affiliatesAll.filter(a =>
          !q || this.normalize(a.name).includes(q)
        );
      })
    );

  /**
   * Construye el catálogo de afiliados a partir de los conductores.
   * No necesita una petición adicional al backend.
   */
  get affiliatesAll(): any[] {
    const affiliates = new Map<number, any>();

    this.drivers.forEach(d => {
      const affiliate = d.affiliate;

      if (affiliate?.id) {
        affiliates.set(Number(affiliate.id), {
          id: Number(affiliate.id),
          name: String(affiliate.name ?? '').trim(),
        });
      }
    });

    return Array.from(affiliates.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'es')
    );
  }

  displayFn(field: string) {
    return (item: any): string => {
      return item ? String(item[field] ?? '').trim() : '';
    };
  }

  onSelectConductor(item: any): void {
    this.filters.conductor = String(item.id);
    this.conductorFilterCtrl.setValue(item, { emitEvent: false });
  }

  onSelectAfiliado(item: any): void {
    this.filters.afiliado = String(item.id);
    this.afiliadoFilterCtrl.setValue(item, { emitEvent: false });
  }

  /**
   * Si el usuario escribe o borra manualmente el texto,
   * se elimina la selección anterior. Debe seleccionar una
   * opción del desplegable para filtrar por conductor/afiliado.
   */
  onConductorInputChange(): void {
    const value = this.conductorFilterCtrl.value;

    if (typeof value === 'string') {
      this.filters.conductor = '';
    }
  }

  onAfiliadoInputChange(): void {
    const value = this.afiliadoFilterCtrl.value;

    if (typeof value === 'string') {
      this.filters.afiliado = '';
    }
  }

  // ── Conductores visibles ─────────────────────────────────────────

  /**
   * Muestra:
   * - Conductores activos.
   * - Conductores inactivos que ya tienen nómina en esta quincena.
   *
   * Aplica exclusivamente los filtros confirmados con el botón Aplicar.
   */
  get visibleDrivers(): any[] {
    const f = this.appliedFilters;

    return this.drivers.filter(d => {
      const isActive =
        d.active === undefined ||
        d.active === null ||
        d.active === true ||
        d.active === 1;

      if (!isActive && !this.entryForDriver(d.id)) {
        return false;
      }

      if (f.conductor && String(d.id) !== f.conductor) {
        return false;
      }

      if (
        f.documento &&
        !String(d.document ?? '').toLowerCase().includes(
          f.documento.toLowerCase()
        )
      ) {
        return false;
      }

      if (
        f.afiliado &&
        String(d.affiliate?.id ?? '') !== f.afiliado
      ) {
        return false;
      }

      return true;
    });
  }

  getAffiliateName(driver: any): string {
    return String(driver?.affiliate?.name ?? '').trim();
  }

  private normalize(value: any): string {
    return String(value ?? '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  // ── Estado de la nómina ──────────────────────────────────────────

  get isPaid(): boolean {
    return this.period?.status === 'pagado';
  }

  get totalPaid(): number {
    return this.entries.reduce(
      (sum, entry) => sum + Number(entry.total_pay || 0),
      0
    );
  }

  ngOnInit(): void {
    this.conductorFilterCtrl.valueChanges.subscribe(value => {
      if (typeof value === 'string') {
        this.filters.conductor = '';
      }
    });

    this.afiliadoFilterCtrl.valueChanges.subscribe(value => {
      if (typeof value === 'string') {
        this.filters.afiliado = '';
      }
    });

    this.loadDrivers();
    this.loadPeriod();
  }

  // ── Carga de información ─────────────────────────────────────────

  private loadDrivers(): void {
    this.api.getAuth(ENDPOINTS.DRIVERS.LIST).subscribe({
      next: (res: any) => {
        this.drivers = Array.isArray(res)
          ? res
          : (res?.data ?? []);

        // Refresca las opciones de los autocompletados después
        // de recibir los conductores y sus afiliados.
        this.conductorFilterCtrl.setValue('');
        this.afiliadoFilterCtrl.setValue('');

        this.cdr.detectChanges();
      },
      error: () => {
        this.drivers = [];
        this.toast.error('No se pudieron cargar los conductores.');
        this.cdr.detectChanges();
      },
    });
  }

  /**
   * Busca el período de la quincena seleccionada.
   * Si no existe, muestra la tabla sin nóminas generadas.
   */
  loadPeriod(): void {
    this.loading = true;

    this.api
      .getAuth(`${ENDPOINTS.PAYROLL.PERIODS}?year=${this.year}`)
      .subscribe({
        next: (periods: PayrollPeriodRow[]) => {
          const found = periods.find(
            p => p.month === this.month && p.fortnight === this.fortnight
          );

          if (found) {
            this.period = found;
            this.loadEntries(found.id);
          } else {
            this.period = null;
            this.entries = [];
            this.loading = false;
            this.cdr.detectChanges();
          }
        },
        error: () => {
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }

  private loadEntries(periodId: number): void {
    this.api
      .getAuth(ENDPOINTS.PAYROLL.PERIOD_ENTRIES(periodId))
      .subscribe({
        next: (res: {
          period: PayrollPeriodRow;
          entries: PayrollEntryRow[];
        }) => {
          this.period = res.period;
          this.entries = res.entries;
          this.loading = false;
          this.cdr.detectChanges();
        },
        error: () => {
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }

  // ── Navegación de quincenas ───────────────────────────────────────

  changeFortnight(f: 1 | 2): void {
    this.fortnight = f;
    this.loadPeriod();
  }

  changeMonth(delta: number): void {
    this.month += delta;

    if (this.month > 12) {
      this.month = 1;
      this.year++;
    }

    if (this.month < 1) {
      this.month = 12;
      this.year--;
    }

    this.loadPeriod();
  }

  // ── Filtros ──────────────────────────────────────────────────────

  openFilterPanel(): void {
    this.filterOpen = true;
  }

  closeFilterPanel(): void {
    this.filterOpen = false;
  }

  applyFilters(): void {
    this.appliedFilters = { ...this.filters };

    this.activeFilterCount = Object.values(this.appliedFilters)
      .filter(value => value !== '').length;

    this.closeFilterPanel();
    this.cdr.detectChanges();
  }

  clearFilters(): void {
    this.filters = this.emptyFilters();
    this.appliedFilters = this.emptyFilters();

    this.conductorFilterCtrl.setValue('', { emitEvent: false });
    this.afiliadoFilterCtrl.setValue('', { emitEvent: false });

    this.activeFilterCount = 0;

    this.closeFilterPanel();
    this.cdr.detectChanges();
  }

  // ── Nóminas por conductor ────────────────────────────────────────

  entryForDriver(driverId: number): PayrollEntryRow | undefined {
    return this.entries.find(e => e.driver_id === driverId);
  }

  formatMoney(value: number): string {
    return '$ ' + Number(value || 0).toLocaleString('es-CO', {
      maximumFractionDigits: 0,
    });
  }

  openDriverPayroll(driver: any): void {
    const data: PayrollModalData = {
      driverId: driver.id,
      driverName: driver.name,
      year: this.year,
      month: this.month,
      fortnight: this.fortnight,
      readOnly: this.isPaid,
    };

    const ref = this.dialog.open(PayrollFormModal, {
      data,
      width: '640px',
      maxHeight: '90vh',
    });

    ref.afterClosed().subscribe(result => {
      if (result?.saved) {
        this.loadPeriod();
      }
    });
  }

  // ── Confirmar pago ───────────────────────────────────────────────

  confirmPayment(): void {
    if (!this.entries.length) {
      this.toast.error(
        'Primero genera la nómina de al menos un conductor.'
      );
      return;
    }

    const confirmed = confirm(
      `¿Confirmar el pago de ${this.entries.length} conductor(es) ` +
      `por un total de ${this.formatMoney(this.totalPaid)}? ` +
      'Esto no se puede deshacer.'
    );

    if (!confirmed) return;

    this.api
      .postAuth(ENDPOINTS.PAYROLL.PERIOD_PAY(this.period!.id), {})
      .subscribe({
        next: () => {
          this.toast.success('Nómina pagada');
          this.loadPeriod();
        },
        error: err => {
          this.toast.error(
            err?.error?.message || 'No se pudo confirmar el pago'
          );
        },
      });
  }
}