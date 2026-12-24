import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Page } from '../../core/http/pagination';

/** Range shown and previous/next buttons of a paginated table. */
@Component({
  selector: 'app-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <nav class="pagination" aria-label="Paginación">
      <span>{{ range() }}</span>
      @if (page().totalPages > 1) {
        <div class="actions">
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            [disabled]="page().page === 0"
            (click)="pageChange.emit(page().page - 1)"
          >
            Anterior
          </button>
          <button
            type="button"
            class="btn btn--secondary btn--sm"
            [disabled]="page().page + 1 >= page().totalPages"
            (click)="pageChange.emit(page().page + 1)"
          >
            Siguiente
          </button>
        </div>
      }
    </nav>
  `,
  styles: `
    .pagination {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      min-height: 34px;
      margin-top: 12px;
      font-size: 13px;
      color: var(--gray-500);
    }
  `,
})
export class Pagination {
  readonly page = input.required<Page<unknown>>();
  /** Number of the requested page (starts at 0). */
  readonly pageChange = output<number>();

  protected readonly range = computed(() => {
    const { page, size, totalElements, content } = this.page();
    const first = page * size;
    return `${first + 1}–${first + content.length} de ${totalElements}`;
  });
}
