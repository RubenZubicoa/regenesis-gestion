import { Component, HostListener, OnInit, inject, input, output, signal } from '@angular/core';

import type { Client } from '../../models/client';
import { ClientsService } from '../../services/clients.service';

@Component({
  selector: 'app-client-status-dialog',
  standalone: true,
  templateUrl: './phase-dialog.component.html',
  styleUrl: './phase-dialog.component.scss',
})
export class ClientStatusDialogComponent implements OnInit {
  private readonly clients = inject(ClientsService);

  readonly client = input.required<Client>();

  readonly saved = output<Client>();
  readonly closed = output<void>();

  readonly isActive = signal(true);
  readonly saving = signal(false);
  readonly saveError = signal<string | null>(null);

  ngOnInit(): void {
    this.isActive.set(this.client().isActive);
  }

  setActive(value: boolean): void {
    this.isActive.set(value);
  }

  close(): void {
    if (this.saving()) return;
    this.closed.emit();
  }

  save(): void {
    const current = this.client();
    this.saving.set(true);
    this.saveError.set(null);

    this.clients.changeActive(current, this.isActive()).subscribe({
      next: (client) => {
        this.saving.set(false);
        this.saved.emit(client);
      },
      error: (err: Error) => {
        this.saving.set(false);
        this.saveError.set(err.message);
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}
