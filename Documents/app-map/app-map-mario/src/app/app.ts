import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { MapComponent } from './map/map';  // Importe o MapComponent

@Component({
  selector: 'app-root',
  standalone: true,  // Se estiver usando Angular 17+ (standalone)
  imports: [RouterOutlet, MapComponent],  // Adicione o MapComponent aqui
  templateUrl: './app.html',
  styleUrl: './app.scss'
})
export class App {
  protected readonly title = 'app-map-mario';  // Removido `signal()` se não for necessário
}
