import { Pipe, PipeTransform } from '@angular/core';
import { Grade, Container, gradeLabel, containerLabel } from '../domain/catalogs';

/** Shows the Spanish label of a grade. */
@Pipe({ name: 'grade' })
export class GradePipe implements PipeTransform {
  transform(value: Grade): string {
    return gradeLabel(value);
  }
}

/** Shows the Spanish label of a container type. */
@Pipe({ name: 'container' })
export class ContainerPipe implements PipeTransform {
  transform(value: Container): string {
    return containerLabel(value);
  }
}
