import { Pipe, PipeTransform } from '@angular/core';
import { Calidad, Envase, etiquetaCalidad, etiquetaEnvase } from '../domain/catalogos';

@Pipe({ name: 'calidad' })
export class CalidadPipe implements PipeTransform {
  transform(valor: Calidad): string {
    return etiquetaCalidad(valor);
  }
}

@Pipe({ name: 'envase' })
export class EnvasePipe implements PipeTransform {
  transform(valor: Envase): string {
    return etiquetaEnvase(valor);
  }
}
