// transport-movement-form-modal.component.ts
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatDialogRef, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Observable, combineLatest, startWith, map } from 'rxjs';
import { ApiService } from '../../../../core/services/api/api.service';
import { ENDPOINTS } from '../../../../core/services/api/endpoints';
import { ToastService } from '../../../../core/services/toast/toast';
import { AuthService } from '../../../../core/services/auth.service';

@Component({
  selector: 'app-transport-movement-form-modal',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    MatDialogModule,
    MatAutocompleteModule,
    MatInputModule,
    MatFormFieldModule,
  ],
  templateUrl: './transport-movement-form-modal.html',
  styleUrl: './transport-movement-form-modal.scss'
})
export class TransportMovementFormModalComponent implements OnInit {

  private dialogRef = inject(MatDialogRef<TransportMovementFormModalComponent>);
  private api = inject(ApiService);
  private toast = inject(ToastService);
  private auth = inject(AuthService);
  data = inject(MAT_DIALOG_DATA);

  // --- Catálogos crudos desde la API ---
  drivers: any[] = [];
  patios: any[] = [];
  shippingLines: any[] = [];
  transportAssistants: any[] = [];
  transportCompanies: any[] = [];
  clients: any[] = [];
  affiliates: any[] = [];
  containers: any[] = [];
  freights: any[] = [];
  operations: any[] = [];
  vehicles: any[] = [];

  // --- FormControls para cada autocomplete ---
  conductorCtrl = new FormControl('');
  patioCtrl = new FormControl('');
  lineaCtrl = new FormControl('');
  auxiliarTransporteCtrl = new FormControl('');
  empresaTransporteCtrl = new FormControl('');
  clienteCtrl = new FormControl('');
  afiliadoCtrl = new FormControl('');
  contenedorCtrl = new FormControl<any>('');
  fleteCtrl = new FormControl('');
  operacionCtrl = new FormControl('');
  vehiclesCtrl = new FormControl('');
  origenCtrl = new FormControl('');
  destinoCtrl = new FormControl('');

  // --- Observables filtrados ---
  filteredDrivers$!: Observable<any[]>;
  filteredPatios$!: Observable<any[]>;
  filteredShippingLines$!: Observable<any[]>;
  filteredTransportAssistants$!: Observable<any[]>;
  filteredTransportCompanies$!: Observable<any[]>;
  filteredClients$!: Observable<any[]>;
  filteredAffiliates$!: Observable<any[]>;
  filteredContainers$!: Observable<any[]>;
  filteredFreights$!: Observable<any[]>;
  filteredOperations$!: Observable<any[]>;
  filteredVehicles$!: Observable<any[]>;
  filteredPatiosDestino$!: Observable<any[]>;

  freightResolved = false;
  fieldErrors: Record<string, boolean> = {};

  get isEdit(): boolean { return !!this.data?.id; }
  get isRegional(): boolean { return this.form.tipoServicio === 'regional'; }

  form = {
    fecha: '',
    cliente: '',
    linea: '',
    origen: '',
    destino: '',
    empresaTransporte: '',
    afiliado: '',
    auxiliarTransporte: '',
    vehiculo: '',
    conductor: '',
    contenedor: '',
    tamano: '',
    operacion: '',
    estado: '',
    estadoTrabajo: '',
    flete: 0,
    comisionPagada: 0,
    transporteComida: 0,
    peajes: null as number | null,   // solo regional, opcional
    cargue: null as number | null,   // solo regional
    descargue: null as number | null, // solo regional
    citaPerdida: false,
    observacion: '',
    fechaFacturar: '',
    tipoServicio: '',
  };

  ngOnInit(): void {
    this.loadCatalogs();
    if (this.isEdit) {
      this.preloadForm();
    } else if (!this.showAfiliadoField && this.userCompanyId) {
      // Si no es admin (company_id !== 2), asigna su company_id como afiliado
      this.form.afiliado = this.userCompanyId;
    }
  }

  private loadCatalogs(): void {
    this.api.getAuth(ENDPOINTS.DRIVERS.LIST).subscribe((d: any) => {
      this.drivers = d;
      this.filteredDrivers$ = this.buildFilter(this.conductorCtrl, this.drivers, 'name');
    });

    this.api.get(ENDPOINTS.PATIOS.LIST).subscribe((d: any) => {
      this.patios = d;
      this.filteredPatios$ = this.buildFilter(this.origenCtrl, this.patios, 'name');
      this.filteredPatiosDestino$ = this.buildFilter(this.destinoCtrl, this.patios, 'name');
    });

    this.api.getAuth(ENDPOINTS.SHIPPING_LINES.LIST).subscribe((d: any) => {
      this.shippingLines = d;
      this.filteredShippingLines$ = this.buildFilter(this.lineaCtrl, this.shippingLines, 'name');
    });

    this.api.getAuth(ENDPOINTS.TRANSPORT_ASSISTANTS.LIST).subscribe((d: any) => {
      this.transportAssistants = d;
      this.filteredTransportAssistants$ = this.buildFilter(this.auxiliarTransporteCtrl, this.transportAssistants, 'name');
    });

    this.api.getAuth(ENDPOINTS.TRANSPORT_COMPANIES.LIST).subscribe((d: any) => {
      this.transportCompanies = d;
      this.filteredTransportCompanies$ = this.buildFilter(this.empresaTransporteCtrl, this.transportCompanies, 'name');
    });

    this.api.getAuth(ENDPOINTS.CLIENTS.LIST).subscribe((d: any) => {
      this.clients = d;
      this.filteredClients$ = this.buildFilter(this.clienteCtrl, this.clients, 'name');
    });

    this.api.getAuth(ENDPOINTS.AFFILIATES.LIST).subscribe((d: any) => {
      this.affiliates = d;
      this.filteredAffiliates$ = this.buildFilter(this.afiliadoCtrl, this.affiliates, 'name');
    });

    this.api.getAuth(ENDPOINTS.CONTAINERS.LIST).subscribe((d: any) => {
      this.containers = d;
      this.filteredContainers$ = this.buildFilter(this.contenedorCtrl, this.containers, 'number');
    });

    this.api.getAuth(ENDPOINTS.FREIGHTS.LIST).subscribe((d: any) => {
      this.freights = d;
      this.filteredFreights$ = this.buildFilter(this.fleteCtrl, this.freights, 'name');
    });

    this.api.getAuth(ENDPOINTS.OPERATIONS.LIST).subscribe((d: any) => {
      this.operations = d;
      this.filteredOperations$ = this.buildFilter(this.operacionCtrl, this.operations, 'name');
    });

    this.api.getAuth(ENDPOINTS.VEHICLES.LIST).subscribe((d: any) => {
      this.vehicles = d;
      this.filteredVehicles$ = this.buildFilter(this.vehiclesCtrl, this.vehicles, 'plate');
    });
  }

  /** Filtra un array por el campo `field` según lo que escriba el usuario */
  private buildFilter(ctrl: FormControl, list: any[], field: string): Observable<any[]> {
    return ctrl.valueChanges.pipe(
      startWith(''),
      map(value => {
        const q = (value ?? '').toString().toLowerCase();
        return q ? list.filter(item => item[field]?.toLowerCase().includes(q)) : list.slice();
      })
    );
  }

  /** Muestra el nombre en el input después de seleccionar */
  displayFn(field: string) {
    return (item: any): string => item ? (item[field] ?? '') : '';
  }

  /** Al seleccionar una opción, guarda el id (o el campo que necesites) en form */
  onSelect(formKey: keyof typeof this.form, item: any, valueKey = 'id'): void {
    (this.form as any)[formKey] = item[valueKey];
  }

  // Cuando selecciona contenedor del autocomplete, trae el tamaño
  onSelectContainer(item: any): void {
    this.form.contenedor = item.id;
    this.form.tamano = item.container_size_id ? String(item.container_size_id) : '';
  }

  close(): void {
    this.dialogRef.close();
  }

  resolveFreight(): void {
    const origenId = this.form.origen;
    const destinoId = this.form.destino;
    const empresaId = this.form.empresaTransporte;
    const condicion = this.form.estado;    // 1=Lleno, 2=Vacío, 3=Carga suelta
    const tamano = this.form.tamano;    // 1=20, 2=40
    const tipo = this.form.tipoServicio;

    // Si es regional o nacional, el flete es manual — no autocalcula
    if (tipo === 'regional' || tipo === 'nacional') {
      this.freightResolved = this.form.flete > 0;
      return;
    }

    if (!origenId || !destinoId || !empresaId || !condicion || !tamano) return;

    this.api.getAuth(ENDPOINTS.FREIGHTS.LIST).subscribe((data: any) => {
      const freights = data as any[];
      const match = freights.find(f =>
        String(f.origin_id) === String(origenId) &&
        String(f.destination_id) === String(destinoId) &&
        String(f.transport_company_id) === String(empresaId) &&
        String(f.condition_id) === String(condicion)
      );

      if (match) {
        let valor = 0;
        if (tamano === '1') valor = Number(match.freight_20 || 0);
        else if (tamano === '2') valor = Number(match.freight_40 || 0);
        else if (tamano === '3') valor = Number(match.freight_45 || 0);

        this.form.flete = valor;
        this.form.comisionPagada = Math.round(valor * 0.10); // ← 10% automático
        this.freightResolved = valor > 0;
      } else {
        this.form.flete = 0;
        this.form.comisionPagada = 0;
        this.freightResolved = false;
      }
    });
  }

  onFleteManualChange(): void {
  this.form.comisionPagada = Math.round(this.form.flete * 0.08);
  this.freightResolved = this.form.flete > 0;
}

  saving = false;

  save(): void {
    if (this.saving) return;

    // Reset errores
    this.fieldErrors = {};

    // Validar
    if (!this.form.fecha) this.fieldErrors['fecha'] = true;
    if (!this.form.cliente) this.fieldErrors['cliente'] = true;
    if (!this.form.linea) this.fieldErrors['linea'] = true;
    if (!this.form.origen) this.fieldErrors['origen'] = true;
    if (!this.form.destino) this.fieldErrors['destino'] = true;
    if (!this.form.operacion) this.fieldErrors['operacion'] = true;
    if (!this.contenedorCtrl.value) this.fieldErrors['contenedor'] = true;
    if (!this.form.tamano) this.fieldErrors['tamano'] = true;
    if (!this.form.empresaTransporte) this.fieldErrors['empresaTransporte'] = true;
    if (!this.form.vehiculo) this.fieldErrors['vehiculo'] = true;
    if (!this.form.conductor) this.fieldErrors['conductor'] = true;
    if (!this.form.afiliado) this.fieldErrors['afiliado'] = true;
    if (!this.form.auxiliarTransporte) this.fieldErrors['auxiliarTransporte'] = true;
    //if (!this.form.transporteComida) this.fieldErrors['transporteComida'] = true;
    if (!this.form.estado) this.fieldErrors['estado'] = true;
    if (!this.form.tipoServicio) this.fieldErrors['tipoServicio'] = true;

    if (Object.keys(this.fieldErrors).length > 0) {
      this.toast.error('Completa todos los campos obligatorios');
      return;
    }

    if ((this.form.tipoServicio === 'regional' || this.form.tipoServicio === 'nacional')
      && !this.form.flete) {
      this.fieldErrors['flete'] = true;
    }

    if (!this.freightResolved) {
      this.toast.error('No existe una tarifa registrada para esta ruta, empresa, condición y tamaño');
      return;
    }

    this.saving = true;

    const ctrlValue = this.contenedorCtrl.value;

    // Caso 1: seleccionó del autocomplete → ya tiene el id y el tamaño ya fue cargado
    if (ctrlValue && typeof ctrlValue === 'object' && ctrlValue.id) {
      this.submitTrip(ctrlValue.id);
      return;
    }

    // Caso 2: escribió manualmente → crear con el tamaño seleccionado
    const containerNumber = typeof ctrlValue === 'string' ? ctrlValue.trim() : '';

    if (!containerNumber) {
      this.submitTrip(null);
      return;
    }

    this.api.postAuth(ENDPOINTS.CONTAINERS.FIND_OR_CREATE, {
      number: containerNumber,
      container_size_id: this.form.tamano ? Number(this.form.tamano) : null  // ← incluye el tamaño
    }).subscribe({
      next: (res: any) => {
        this.submitTrip(res.container.id);
      },
      error: () => {
        this.saving = false;
        console.error('Error al resolver contenedor');
      }
    });
  }

  private preloadForm(): void {
    const d = this.data;
    this.form.fecha = d.trip_date ?? '';
    this.form.cliente = d.client_id ?? '';
    this.form.estado = d.client_status ?? '';
    this.form.estadoTrabajo = d.work_status ?? '';
    this.form.tipoServicio = d.service_type ?? ''; 
    this.form.flete = Number(d.freight_value || 0);
    this.form.comisionPagada = Number(d.commission_paid || 0);
    this.form.transporteComida = Number(d.transport_food_value || 0);
    this.form.peajes = d.toll_value != null ? Number(d.toll_value) : null;
    this.form.cargue = d.loading_value != null ? Number(d.loading_value) : null;
    this.form.descargue = d.unloading_value != null ? Number(d.unloading_value) : null;
    this.form.citaPerdida = d.missed_appointment ?? false;   // ← esta
    this.form.observacion = d.observations ?? '';
    this.form.fechaFacturar = d.invoice_send_date ?? '';

    // IDs para los campos del form
    this.form.cliente = d.client_id ?? '';
    this.form.linea = d.shipping_line_id ?? '';
    this.form.origen = d.origin_id ?? '';
    this.form.destino = d.destination_id ?? '';
    this.form.operacion = d.operation_id ?? '';
    this.form.empresaTransporte = d.transport_company_id ?? '';
    this.form.vehiculo = d.vehicle_id ?? '';
    this.form.conductor = d.driver_id ?? '';
    this.form.afiliado = d.affiliate_id ?? '';
    this.form.auxiliarTransporte = d.transport_assistant_id ?? '';
    this.form.tamano = d.container?.container_size_id
      ? String(d.container.container_size_id) : '';

    // Pre-carga los controles de autocomplete con los objetos anidados
    if (d.client) this.clienteCtrl.setValue(d.client, { emitEvent: false });
    if (d.shippingLine) this.lineaCtrl.setValue(d.shippingLine, { emitEvent: false });
    if (d.origin) this.origenCtrl.setValue(d.origin, { emitEvent: false });
    if (d.destination) this.destinoCtrl.setValue(d.destination, { emitEvent: false });
    if (d.operation) this.operacionCtrl.setValue(d.operation, { emitEvent: false });
    if (d.container) this.contenedorCtrl.setValue(d.container, { emitEvent: false });
    if (d.transportCompany) this.empresaTransporteCtrl.setValue(d.transportCompany, { emitEvent: false });
    if (d.vehicle) this.vehiclesCtrl.setValue(d.vehicle, { emitEvent: false });
    if (d.driver) this.conductorCtrl.setValue(d.driver, { emitEvent: false });
    if (d.affiliate) this.afiliadoCtrl.setValue(d.affiliate, { emitEvent: false });
    if (d.transportAssistant) this.auxiliarTransporteCtrl.setValue(d.transportAssistant, { emitEvent: false });

    // Flete ya resuelto si viene con valor
    if (Number(d.freight_value) > 0) this.freightResolved = true;
  }

  private submitTrip(containerId: number | null): void {
    const payload = {
      trip_date: this.form.fecha,
      client_id: this.form.cliente || null,
      transport_company_id: this.form.empresaTransporte || null,
      vehicle_id: this.form.vehiculo || null,
      driver_id: this.form.conductor || null,
      affiliate_id: this.form.afiliado || null,
      transport_assistant_id: this.form.auxiliarTransporte || null,
      shipping_line_id: this.form.linea || null,
      origin_id: this.form.origen || null,
      destination_id: this.form.destino || null,
      container_number_id: containerId,
      operation_id: this.form.operacion || null,
      client_status: this.form.estado || null,
      freight_value: this.form.flete || 0,
      commission_paid: this.form.comisionPagada || 0,
      work_status: this.form.estadoTrabajo || null,
      transport_food_value: this.form.transporteComida || 0,
      missed_appointment: this.form.citaPerdida,   // ← esta
      observations: this.form.observacion || null,
      invoice_send_date: this.form.fechaFacturar || null,
      service_type: this.form.tipoServicio || null,
      // Peajes, cargue y descargue solo se guardan si el servicio es regional;
      // si cambian a local/nacional se limpian.
      toll_value: this.isRegional ? this.moneyOrNull(this.form.peajes) : null,
      loading_value: this.isRegional ? this.moneyOrNull(this.form.cargue) : null,
      unloading_value: this.isRegional ? this.moneyOrNull(this.form.descargue) : null,
    };

    const request$ = this.isEdit
      ? this.api.putAuth(ENDPOINTS.TRIPS.UPDATE(this.data.id), payload)
      : this.api.postAuth(ENDPOINTS.TRIPS.CREATE, payload);

    request$.subscribe({
      next: (res: any) => {
        this.saving = false;
        this.toast.success(this.isEdit ? 'Movimiento actualizado' : 'Movimiento guardado');
        this.dialogRef.close({ saved: true, data: res });
      },
      error: (err) => {
        this.saving = false;
        this.toast.error('Error al guardar');
        console.error(err);
      }
    });
  }

  private moneyOrNull(v: any): number | null {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    return isNaN(n) || n < 0 ? null : n;
  }

  private getWeek(date: Date): number {
    const start = new Date(date.getFullYear(), 0, 1);
    const diff = date.getTime() - start.getTime();
    return Math.ceil((diff / 86400000 + start.getDay() + 1) / 7);
  }

  vehicleDocAlert = '';

  onSelectVehicle(item: any): void {
    this.form.vehiculo = item.id;
    this.vehicleDocAlert = '';

    // Verificar documentos vencidos
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const alerts: string[] = [];

    if (item.soat_expiration && new Date(item.soat_expiration) < today) {
      alerts.push(`SOAT vencido (${item.soat_expiration.toString().substring(0, 10)})`);
    }
    if (item.rtm_expiration && new Date(item.rtm_expiration) < today) {
      alerts.push(`RTM vencido (${item.rtm_expiration.toString().substring(0, 10)})`);
    }

    if (alerts.length) {
      this.vehicleDocAlert = alerts.join(' · ');
      this.toast.error(`Vehículo con documentos vencidos: ${this.vehicleDocAlert}`);
    }

    if (item.driver) {
      this.form.conductor = item.driver.id;
      this.conductorCtrl.setValue(item.driver, { emitEvent: false });
    }
    if (item.affiliate) {
      this.form.afiliado = item.affiliate.id;
      this.afiliadoCtrl.setValue(item.affiliate, { emitEvent: false });
    }
  }

  get userCompanyId(): any { return this.auth.getUser()?.company_id ?? null; }
  get showAfiliadoField(): boolean { return this.userCompanyId == 2; }
}